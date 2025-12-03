Đặc điểm,Code cũ (Base project),Code mới (eda.ipynb / prediction)
Thuật toán,LinearRegression (Đường thẳng đơn giản),"RandomForestRegressor (Phức tạp, mạnh mẽ hơn)"
Dữ liệu học,"Chỉ dùng dãy số 1, 2, 3... (Thời gian)","Dùng RSI, MACD, Bollinger Bands, Giá quá khứ"
Độ thông minh,Kém (Chỉ vẽ đường thẳng theo xu hướng),Khá (Biết nhìn chỉ báo để đoán)


thuật toán linear : 
import os
import time
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sklearn.linear_model import LinearRegression

# 👇 Import đúng Class PredictionLog mà bạn yêu cầu
from database.models import MarketData, PredictionLog

# 1. Cấu hình DB
DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL and "+asyncpg" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.replace("+asyncpg", "") # Pandas cần driver sync

engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)

# Chu kỳ chạy (mặc định 1 tiếng)
INTERVAL = int(os.getenv("SCHEDULE_INTERVAL", 3600))

def run_linear_prediction():
    print("🧠 [PREDICTION] Bắt đầu dự đoán (Linear Regression)...")
    session = Session()
    
    try:
        # Lấy danh sách coin
        symbols_df = pd.read_sql("SELECT DISTINCT symbol FROM market_data", engine)
        symbols = symbols_df['symbol'].tolist()
        
        for symbol in symbols:
            # 1. Lấy dữ liệu lịch sử (50 nến gần nhất)
            query = f"""
                SELECT timestamp, close 
                FROM market_data 
                WHERE symbol = '{symbol}' 
                ORDER BY timestamp DESC 
                LIMIT 50
            """
            df = pd.read_sql(query, engine)
            
            # Cần ít nhất 10 điểm dữ liệu để vẽ đường thẳng
            if len(df) < 10: continue
            
            # Đảo ngược lại để đúng thứ tự thời gian (Cũ -> Mới)
            df = df.iloc[::-1].reset_index(drop=True)
            
            # 2. Chuẩn bị dữ liệu cho Linear Regression
            # X = Số thứ tự [0, 1, 2...]
            # y = Giá [90000, 91000...]
            X = np.array(df.index).reshape(-1, 1)
            y = df['close'].values
            
            # 3. Train Model
            model = LinearRegression()
            model.fit(X, y)
            
            # 4. Dự đoán tương lai (Bước tiếp theo: len(df))
            next_index = [[len(df)]]
            predicted_price = model.predict(next_index)[0]
            
            # 5. Tính toán các thông số
            current_price = df.iloc[-1]['close']
            direction = "UP" if predicted_price > current_price else "DOWN"
            
            # Tính độ tin cậy (R-squared): Xem đường thẳng khớp dữ liệu đến đâu
            # 1.0 là khớp hoàn hảo, < 0.5 là dữ liệu quá nhiễu
            confidence = model.score(X, y)
            
            # Thời gian mục tiêu (1 tiếng sau)
            target_time = datetime.utcnow() + timedelta(hours=1)
            
            print(f"   -> {symbol}: ${current_price} -> ${predicted_price:.2f} ({direction}) | R2: {confidence:.2f}")
            
            # 6. LƯU VÀO BẢNG 'PREDICTIONS' (Dùng class PredictionLog)
            prediction_record = PredictionLog(
                symbol=symbol,
                timestamp=datetime.utcnow(),
                
                # Metadata
                model_name="LinearRegression",
                
                # Giá hiện tại & Dự đoán
                current_price=float(current_price),
                predicted_price=float(predicted_price),
                
                # Xu hướng & Độ tin cậy
                predicted_direction=direction,
                confidence=float(confidence),
                
                # Dự đoán cho thời điểm nào?
                target_time=target_time
            )
            
            session.add(prediction_record)
            
        session.commit()
        print("💾 Đã lưu kết quả vào bảng 'predictions'.")

    except Exception as e:
        session.rollback()
        print(f"❌ Lỗi Prediction: {e}")
    finally:
        session.close()

if __name__ == "__main__":
    print(f"🚀 Prediction Service Started.")
    # Chờ 10s để các service khác ổn định
    time.sleep(10)
    
    while True:
        run_linear_prediction()
        print(f"💤 Sleeping {INTERVAL}s...")
        time.sleep(INTERVAL)