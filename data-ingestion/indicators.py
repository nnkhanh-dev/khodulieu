import pandas as pd
import ta
from ta.momentum import RSIIndicator
from ta.trend import MACD, EMAIndicator
from ta.volatility import BollingerBands

def calculate_indicators(df: pd.DataFrame):
    """
    Input: DataFrame chứa các cột ['close', 'high', 'low', 'volume']
    Output: Dictionary chứa giá trị indicators của cây nến cuối cùng
    """
    try:
        # Đảm bảo dữ liệu là float và xử lý missing value
        close = df['close'].astype(float)
        
        # Nếu dữ liệu quá ít (dưới 20 dòng), trả về None để tránh lỗi
        if len(close) < 20:
            return {}

        # 1. RSI (14)
        rsi_indicator = RSIIndicator(close=close, window=14)
        current_rsi = rsi_indicator.rsi().iloc[-1]

        # 2. MACD (12, 26, 9)
        macd_indicator = MACD(close=close, window_slow=26, window_fast=12, window_sign=9)
        current_macd = macd_indicator.macd().iloc[-1]
        current_signal = macd_indicator.macd_signal().iloc[-1]

        # 3. Bollinger Bands (20, 2)
        bb_indicator = BollingerBands(close=close, window=20, window_dev=2)
        bb_upper = bb_indicator.bollinger_hband().iloc[-1]
        bb_lower = bb_indicator.bollinger_lband().iloc[-1]

        # 4. EMA (50, 200)
        ema_50 = EMAIndicator(close=close, window=50).ema_indicator().iloc[-1] if len(close) >= 50 else None
        ema_200 = EMAIndicator(close=close, window=200).ema_indicator().iloc[-1] if len(close) >= 200 else None

        # Trả về kết quả (xử lý NaN nếu có)
        return {
            "rsi": float(current_rsi) if not pd.isna(current_rsi) else None,
            "macd": float(current_macd) if not pd.isna(current_macd) else None,
            "macd_signal": float(current_signal) if not pd.isna(current_signal) else None,
            "bb_upper": float(bb_upper) if not pd.isna(bb_upper) else None,
            "bb_lower": float(bb_lower) if not pd.isna(bb_lower) else None,
            "ema_50": float(ema_50) if ema_50 and not pd.isna(ema_50) else None,
            "ema_200": float(ema_200) if ema_200 and not pd.isna(ema_200) else None
        }

    except Exception as e:
        print(f"⚠️ Error calculating indicators: {e}")
        return {}