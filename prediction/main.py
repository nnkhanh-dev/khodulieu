import os
import time
import json
import joblib
import pandas as pd
import numpy as np
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import TimeSeriesSplit
from ta.momentum import RSIIndicator
from ta.trend import MACD, SMAIndicator
from ta.volatility import BollingerBands
from scipy.stats import zscore

# Import các models từ database
from database.models import MarketData, PredictionLog, TrainedModel

# --- 1. CẤU HÌNH KẾT NỐI DB ---
DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL and "+asyncpg" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.replace("+asyncpg", "") 

engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)

MODEL_DIR = "prediction/models"
os.makedirs(MODEL_DIR, exist_ok=True)

SYMBOLS = [
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'ADAUSDT',
    'XRPUSDT', 'DOGEUSDT', 'DOTUSDT', 'LINKUSDT', 'MATICUSDT'
]

# --- 2. CÁC HÀM XỬ LÝ DỮ LIỆU CHUYÊN SÂU ---

def get_data(symbol, limit=2000):
    """Lấy dữ liệu, tăng limit để tính toán chỉ báo chính xác hơn"""
    query = f"""
        SELECT timestamp, open, high, low, close, volume 
        FROM market_data 
        WHERE symbol = '{symbol}' 
        ORDER BY timestamp DESC 
        LIMIT {limit}
    """
    df = pd.read_sql(query, engine)
    return df

def clean_and_prepare_data(df):
    """
    Hàm xử lý đồng bộ và làm sạch dữ liệu:
    1. Sắp xếp lại theo thời gian.
    2. Resample: Lấp đầy các giờ bị thiếu (quan trọng để giữ nhịp thời gian).
    3. Tính Log Returns: Chuyển giá về dạng phần trăm thay đổi để train tốt hơn.
    """
    if df.empty: return df
    
    df = df.copy()
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df = df.set_index('timestamp').sort_index()

    # Resample 1H: Đảm bảo không bị nhảy cóc thời gian
    # Forward fill giá (lấy giá giờ trước điền vào), Fill 0 cho volume
    df_resampled = df.resample('1h').agg({
        'open': 'first', 'high': 'max', 'low': 'min', 'close': 'last', 'volume': 'sum'
    })
    df_resampled[['open', 'high', 'low', 'close']] = df_resampled[['open', 'high', 'low', 'close']].ffill()
    df_resampled['volume'] = df_resampled['volume'].fillna(0)
    
    # Tính Log Return (Ln(Pt / Pt-1)) - Chuẩn hóa biến động giá
    # Log return có phân phối chuẩn tốt hơn Simple return
    df_resampled['log_ret'] = np.log(df_resampled['close'] / df_resampled['close'].shift(1))
    
    # Loại bỏ dòng đầu tiên bị NaN do shift
    df_resampled.dropna(subset=['log_ret'], inplace=True)
    
    return df_resampled

def add_features_optimized(df):
    """
    Tạo features dạng Tỉ lệ (Ratio/Percentage) thay vì Giá tuyệt đối.
    Giúp model học được pattern dù giá là 10k hay 60k.
    """
    df = df.copy()
    
    # 1. RSI (Đã chuẩn hóa 0-100)
    df['rsi'] = RSIIndicator(close=df['close'], window=14).rsi()
    
    # 2. MACD Diff (Histogram) - Quan trọng hơn MACD line
    macd = MACD(close=df['close'])
    df['macd_diff'] = macd.macd_diff() 
    
    # 3. Bollinger Bands: Dùng %B và Band Width
    bb = BollingerBands(close=df['close'], window=20, window_dev=2)
    df['bb_width'] = (bb.bollinger_hband() - bb.bollinger_lband()) / df['close'] # Độ rộng band
    df['bb_pct'] = bb.bollinger_pband() # Vị trí giá trong band (0-1)
    
    # 4. Khoảng cách tới SMA 20 (%)
    sma_20 = SMAIndicator(close=df['close'], window=20).sma_indicator()
    df['dist_sma_20'] = (df['close'] - sma_20) / sma_20
    
    # 5. Volume Change
    df['vol_change'] = df['volume'].pct_change()
    
    # 6. Lag Features (Dùng Log Return của quá khứ)
    df['log_ret_lag1'] = df['log_ret'].shift(1)
    df['log_ret_lag2'] = df['log_ret'].shift(2)
    df['log_ret_lag3'] = df['log_ret'].shift(3)
    
    # Xử lý vô cực và NaN
    df.replace([np.inf, -np.inf], 0, inplace=True)
    
    return df

# --- 3. HÀM TRAIN (CÓ LỌC NHIỄU) ---

def train_model(symbol):
    print(f"🧠 [TRAIN] Đang xử lý {symbol} (Chế độ giảm nhiễu)...")
    session = Session()
    
    try:
        # A. Lấy dữ liệu (Lấy nhiều hơn để tính indicator chính xác)
        raw_df = get_data(symbol, limit=1000)
        if len(raw_df) < 200:
            print(f"   ⚠️ Không đủ dữ liệu ({len(raw_df)} dòng). Bỏ qua.")
            return None
        
        # B. Clean & Feature Engineering
        df = clean_and_prepare_data(raw_df)
        df = add_features_optimized(df)
        
        # C. Target: Dự đoán Log Return của nến tiếp theo
        df['target'] = df['log_ret'].shift(-1)
        
        # D. Lọc nhiễu (Noise Reduction) bằng Z-Score
        # Chỉ áp dụng lọc nhiễu cho tập train, không drop khi tính indicator
        df['z_score'] = zscore(df['log_ret'].fillna(0))
        # Loại bỏ các nến có biến động > 3 độ lệch chuẩn (Outliers/Flash crash)
        df_clean = df[(df['z_score'].abs() < 3)].dropna()
        
        feature_cols = [
            'rsi', 'macd_diff', 'bb_width', 'bb_pct', 
            'dist_sma_20', 'vol_change', 
            'log_ret', 'log_ret_lag1', 'log_ret_lag2', 'log_ret_lag3'
        ]
        
        X = df_clean[feature_cols]
        y = df_clean['target']
        
        # E. Train với TimeSeriesSplit (Không shuffle để giữ tính thời gian)
        # Sử dụng tham số hạn chế Overfitting
        model = RandomForestRegressor(
            n_estimators=200, 
            max_depth=15,       # Giới hạn độ sâu cây
            min_samples_leaf=5, # Cần ít nhất 5 mẫu mới tạo lá (giảm nhiễu)
            random_state=42, 
            n_jobs=-1
        )
        model.fit(X, y)
        
        # Đánh giá nhanh trên 20% dữ liệu cuối
        last_chunk = int(len(X) * 0.2)
        score = model.score(X.iloc[-last_chunk:], y.iloc[-last_chunk:])
        print(f"   ✅ R2 Score (Last 20%): {score:.4f}")
        
        # F. Lưu model
        timestamp_str = datetime.now().strftime('%Y%m%d_%H%M')
        model_filename = f"{symbol}_RF_Enhanced_{timestamp_str}.joblib"
        model_path = os.path.join(MODEL_DIR, model_filename)
        joblib.dump(model, model_path)
        
        # G. Lưu Metadata
        trained_record = TrainedModel(
            model_name=model_filename,
            created_at=datetime.utcnow(),
            algorithm="RF_LogReturn_Denoised",
            features_used=",".join(feature_cols),
            timeframe="1h",
            metrics=json.dumps({"r2_score": score}),
            file_path=model_path,
            is_active=True
        )
        session.add(trained_record)
        session.commit()
        
        return model

    except Exception as e:
        session.rollback()
        print(f"❌ Lỗi Train: {e}")
        return None
    finally:
        session.close()

# --- 4. HÀM DỰ ĐOÁN (CONVERT TỪ LOG RETURN -> PRICE) ---

def predict_next_price(symbol):
    print(f"🔮 [PREDICT] {symbol}...")
    
    # Load model
    try:
        model_files = [f for f in os.listdir(MODEL_DIR) if f.startswith(symbol) and f.endswith(".joblib")]
        if not model_files:
            print("   ⚠️ Chưa có model. Train mới...")
            model = train_model(symbol)
            if not model: return
        else:
            latest_file = max([os.path.join(MODEL_DIR, f) for f in model_files], key=os.path.getctime)
            model = joblib.load(latest_file)
    except Exception as e:
        print(f"   ⚠️ Lỗi load model: {e}")
        return

    # Lấy dữ liệu và xử lý y hệt lúc train
    raw_df = get_data(symbol, limit=200) 
    if len(raw_df) < 50: return

    df = clean_and_prepare_data(raw_df)
    df = add_features_optimized(df)
    
    last_row = df.iloc[[-1]]
    
    feature_cols = [
        'rsi', 'macd_diff', 'bb_width', 'bb_pct', 
        'dist_sma_20', 'vol_change', 
        'log_ret', 'log_ret_lag1', 'log_ret_lag2', 'log_ret_lag3'
    ]
    
    if last_row[feature_cols].isnull().values.any():
        print("   ⚠️ Dữ liệu thiếu tính toán. Bỏ qua.")
        return

    # 1. Dự đoán Log Return
    pred_log_ret = model.predict(last_row[feature_cols])[0]
    
    # 2. Tính ra giá dự đoán từ Log Return
    # Công thức: Price_next = Price_current * exp(pred_log_ret)
    current_price = raw_df.iloc[0]['close'] # Lấy giá đóng cửa thực tế mới nhất (do sort DESC ở query)
    predicted_price = current_price * np.exp(pred_log_ret)
    
    direction = "UP" if predicted_price > current_price else "DOWN"
    conf_msg = f"Biến động dự kiến: {pred_log_ret*100:.3f}%"
    
    print(f"   👉 Hiện tại: {current_price} -> Dự đoán: {predicted_price:.2f} | {direction} | {conf_msg}")
    
    # Lưu DB
    session = Session()
    try:
        prediction_record = PredictionLog(
            symbol=symbol,
            timestamp=datetime.utcnow(),
            model_name="RF_Enhanced",
            current_price=float(current_price),
            predicted_price=float(predicted_price),
            predicted_direction=direction,
            confidence=0.0, 
            target_time=datetime.utcnow()
        )
        session.add(prediction_record)
        session.commit()
    except Exception as e:
        print(f"   ❌ Lỗi lưu DB: {e}")
    finally:
        session.close()

# --- 5. MAIN LOOP ---

if __name__ == "__main__":
    print("🚀 Prediction Service Started (Enhanced Version)...")
    
    print("\n🔄 --- INITIAL TRAINING ---")
    for symbol in SYMBOLS:
        train_model(symbol)

    while True:
        print("\n🔄 --- PREDICTION CYCLE ---")
        for symbol in SYMBOLS:
            predict_next_price(symbol)
        
        sleep_time = int(os.getenv("SCHEDULE_INTERVAL", 300))
        print(f"💤 Sleeping {sleep_time}s...")
        time.sleep(sleep_time)