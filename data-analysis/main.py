import os
import time
import pandas as pd
import numpy as np
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from database.models import MarketData, AnalysisResult, Base

# 1. Cấu hình kết nối DB (Sử dụng Driver Sync psycopg2)
DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL and "+asyncpg" in DATABASE_URL:
    # SQLAlchemy sync engine không dùng asyncpg, phải bỏ đi
    DATABASE_URL = DATABASE_URL.replace("+asyncpg", "")

engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)

# Lấy chu kỳ chạy từ biến môi trường (mặc định 300s = 5 phút)
INTERVAL = int(os.getenv("SCHEDULE_INTERVAL", 300))

# --- DANH MỤC PHÂN LOẠI COIN ---
COIN_CATEGORIES = {
    'Layer 1': ['BTC', 'ETH', 'SOL', 'ADA', 'DOT', 'AVAX', 'BNB', 'MATIC'],
    'DeFi': ['UNI', 'LINK', 'AAVE', 'MKR'],
    'Meme': ['DOGE', 'SHIB', 'PEPE'],
    'Exchange': ['BNB', 'KCS', 'HT'],
    'Other': []
}

def get_category(symbol_pair):
    """Hàm xác định loại coin dựa trên symbol"""
    # Cắt chữ USDT đi (VD: BTCUSDT -> BTC)
    symbol = symbol_pair.replace("USDT", "")
    for category, coins in COIN_CATEGORIES.items():
        if symbol in coins:
            return category
    return "Other"

def init_db_sync():
    """Tạo bảng nếu chưa có (Dùng engine sync)"""
    # Import models để metadata nhận diện được bảng
    import database.models
    Base.metadata.create_all(engine)
    print("✅ Database tables verified (Sync mode).")

def analyze_market():
    print("📊 [ANALYSIS] Bắt đầu phân tích thị trường...")
    session = Session()
    
    try:
        # Lấy danh sách tất cả các đồng coin đang có trong DB
        symbols_df = pd.read_sql("SELECT DISTINCT symbol FROM market_data", engine)
        symbols = symbols_df['symbol'].tolist()
        
        if not symbols:
            print("⚠️ Chưa có dữ liệu coin nào trong market_data.")
            return

        for symbol in symbols:
            # Lấy dữ liệu 24 nến gần nhất (tương đương 24 giờ nếu nến 1h)
            query = f"""
                SELECT close, volume, rsi 
                FROM market_data 
                WHERE symbol = '{symbol}' 
                ORDER BY timestamp DESC 
                LIMIT 24
            """
            df = pd.read_sql(query, engine)
            
            # Nếu ít dữ liệu quá thì bỏ qua
            if len(df) < 5: 
                continue
            
            # --- TÍNH TOÁN CHỈ SỐ ---
            
            # 1. Độ biến động (Volatility): Tính độ lệch chuẩn của giá
            volatility = df['close'].std()
            
            # 2. Volume trung bình
            avg_volume = df['volume'].mean()
            
            # 3. RSI trung bình
            rsi_avg = df['rsi'].mean()
            
            # 4. Xác định Xu hướng (Trend)
            current_price = df.iloc[0]['close']
            ma_price = df['close'].mean()
            
            trend = "SIDEWAY"
            if current_price > ma_price * 1.005: 
                trend = "UPTREND"
            elif current_price < ma_price * 0.995: 
                trend = "DOWNTREND"
            
            # 5. Xác định Category
            # (Lưu ý: Nếu bảng AnalysisResult chưa có cột 'category', bạn cần thêm vào models.py hoặc bỏ dòng này)
            # category = get_category(symbol)
            
            # --- LƯU VÀO DATABASE ---
            analysis_record = AnalysisResult(
                symbol=symbol,
                volatility=float(volatility) if not pd.isna(volatility) else 0.0,
                avg_volume=float(avg_volume) if not pd.isna(avg_volume) else 0.0,
                price_trend=trend,
                rsi_avg=float(rsi_avg) if not pd.isna(rsi_avg) else 0.0
            )
            
            session.add(analysis_record)
            
            # In ra log cho đẹp
            cat_label = get_category(symbol)
            print(f"   -> {symbol} ({cat_label}): {trend} | Vol: {volatility:.2f} | RSI: {rsi_avg:.1f}")

        # Commit lưu tất cả vào DB
        session.commit()
        print("💾 Đã lưu kết quả phân tích thành công.")

    except Exception as e:
        session.rollback()
        print(f"❌ Lỗi trong quá trình phân tích: {e}")
    finally:
        session.close()

if __name__ == "__main__":
    print(f"🚀 Data Analysis Service started. Interval: {INTERVAL}s")
    
    # Chờ 10s cho DB ổn định khi mới khởi động
    time.sleep(10)
    
    # Đảm bảo bảng tồn tại trước khi chạy
    try:
        init_db_sync()
    except Exception as e:
        print(f"⚠️ Warning init db: {e}")

    while True:
        analyze_market()
        print(f"💤 Sleeping {INTERVAL}s...")
        time.sleep(INTERVAL)