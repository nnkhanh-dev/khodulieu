from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, Index
from datetime import datetime
from .config import Base

# =======================================================
# 1. BẢNG DỮ LIỆU HUẤN LUYỆN (MARKET DATA / OHLCV)
# =======================================================
class MarketData(Base):
    __tablename__ = "market_data"

    id = Column(Integer, primary_key=True, autoincrement=True)
    
    # Composite Index: Giúp query cực nhanh theo cặp coin và thời gian
    # VD: Lấy dữ liệu BTCUSDT từ năm 2023 đến 2024
    symbol = Column(String(20), index=True)  # VD: BTCUSDT
    timestamp = Column(DateTime, index=True) # Thời gian đóng nến (Close Time)
    
    # --- A. OHLCV (Core Features - Bắt buộc cho AI) ---
    # Thay vì lưu 1 giá, ta lưu cấu trúc nến để AI hiểu biên độ dao động
    open = Column(Float)   # Giá mở nến
    high = Column(Float)   # Giá cao nhất trong phiên
    low = Column(Float)    # Giá thấp nhất trong phiên
    close = Column(Float)  # Giá đóng nến (Target quan trọng nhất)
    volume = Column(Float) # Khối lượng giao dịch trong phiên đó (Không dùng volume 24h)
    
    # --- B. Calculated Features (Indicators - Tính sẵn để train nhanh hơn) ---
    # Lưu sẵn vào DB để lúc train không phải tính lại hàng triệu dòng
    rsi = Column(Float, nullable=True)          # Sức mạnh thị trường
    macd = Column(Float, nullable=True)         # Xu hướng
    macd_signal = Column(Float, nullable=True)
    bb_upper = Column(Float, nullable=True)     # Bollinger Band trên
    bb_lower = Column(Float, nullable=True)     # Bollinger Band dưới
    ema_50 = Column(Float, nullable=True)       # Xu hướng trung hạn
    ema_200 = Column(Float, nullable=True)      # Xu hướng dài hạn
    
    # --- C. Labeling/Targets (Optional - Dùng để kiểm tra dữ liệu) ---
    # Giá trị biến động so với nến trước đó (Log return hoặc %)
    price_change_percent = Column(Float, nullable=True) 

    __table_args__ = (
        Index('idx_symbol_timestamp', 'symbol', 'timestamp', unique=True),
    )

# =======================================================
# 2. BẢNG LƯU KẾT QUẢ DỰ ĐOÁN (PREDICTION LOGS)
# =======================================================
class PredictionLog(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    symbol = Column(String(20), index=True)
    
    # Model Metadata
    model_name = Column(String(50)) # VD: "LSTM_V1", "XGBoost_1H"
    
    # Inputs (Snapshot giá lúc dự đoán)
    current_price = Column(Float)
    
    # Outputs (Dự đoán)
    predicted_price = Column(Float)      # Giá dự đoán cụ thể
    predicted_direction = Column(String(10)) # "UP" / "DOWN" / "SIDEWAYS"
    confidence = Column(Float)           # Độ tin cậy (0.0 - 1.0)
    target_time = Column(DateTime)       # Dự đoán cho thời điểm nào? (VD: 1 tiếng sau)
    
    # Feedback Loop (Để Retrain sau này)
    # Sau khi thời gian trôi qua, worker sẽ update giá thật vào đây để tính độ sai lệch
    actual_price = Column(Float, nullable=True) 
    error_rate = Column(Float, nullable=True)   # |Predicted - Actual| / Actual

# =======================================================
# 3. BẢNG QUẢN LÝ MODEL (MODEL REGISTRY)
# =======================================================
class TrainedModel(Base):
    __tablename__ = "trained_models"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    model_name = Column(String(50), unique=True) # Tên file model
    created_at = Column(DateTime, default=datetime.utcnow)
    
    algorithm = Column(String(50))    # VD: "LSTM", "RandomForest"
    features_used = Column(String)    # VD: "close,volume,rsi,macd"
    timeframe = Column(String(10))    # VD: "1h", "4h", "1d"
    
    metrics = Column(String)          # JSON string lưu kết quả test: {"mse": 0.002, "accuracy": 75%}
    file_path = Column(String(200))   # Đường dẫn file .pkl hoặc .h5
    is_active = Column(Boolean, default=False)

# =======================================================
# 4. BẢNG KẾT QUẢ PHÂN TÍCH (DATA ANALYSIS)
# =======================================================
class AnalysisResult(Base):
    __tablename__ = "analysis_results"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    symbol = Column(String(20), index=True)
    
    # Các chỉ số thống kê
    volatility = Column(Float)       # Độ biến động giá (Standard Deviation)
    avg_volume = Column(Float)       # Volume trung bình
    price_trend = Column(String(20)) # UPTREND / DOWNTREND / SIDEWAY
    rsi_avg = Column(Float)          # RSI trung bình trong phiên

# =======================================================
# 5. BẢNG KẾT QUẢ GOM NHÓM (CLUSTERING)
# =======================================================
class CoinCluster(Base):
    __tablename__ = "coin_clusters"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Kết quả gom nhóm
    cluster_id = Column(Integer)      # ID nhóm: 0, 1, 2
    cluster_name = Column(String(50)) # Tên nhóm: "High Risk", "Stable", ...
    symbols_list = Column(String)     # Danh sách coin: "BTC,ETH,BNB"