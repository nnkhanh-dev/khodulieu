from pydantic import BaseModel
from datetime import datetime
from typing import List, Optional

# --- 1. Schema cho Dữ liệu Lịch sử (Vẽ biểu đồ nến) ---
class MarketDataResponse(BaseModel):
    symbol: str
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float
    rsi: Optional[float] = None
    
    class Config:
        from_attributes = True  # Cho phép đọc từ SQLAlchemy Object

# --- 2. Schema cho Kết quả Phân tích (Bảng Dashboard) ---
class AnalysisResponse(BaseModel):
    symbol: str
    price_trend: str
    volatility: float
    avg_volume: float
    rsi_avg: float
    timestamp: datetime

    class Config:
        from_attributes = True

# --- 3. Schema cho Gom nhóm (Biểu đồ tròn/Bảng) ---
class ClusterResponse(BaseModel):
    cluster_name: str
    symbols_list: str  # "BTC,ETH,BNB"
    created_at: datetime

    class Config:
        from_attributes = True

# --- 4. Schema cho Dự đoán (Bảng dự báo) ---
class PredictionResponse(BaseModel):
    symbol: str
    current_price: float
    predicted_price: float
    predicted_direction: str  # UP / DOWN
    confidence: float
    target_time: datetime
    model_name: str

    class Config:
        from_attributes = True