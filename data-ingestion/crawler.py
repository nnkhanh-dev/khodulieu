import httpx
import pandas as pd
from datetime import datetime, timedelta  # <--- THÊM timedelta
from sqlalchemy.dialects.postgresql import insert
from database.config import async_session_maker
from database.models import MarketData
import ta
from ta.momentum import RSIIndicator
from ta.trend import MACD, EMAIndicator
from ta.volatility import BollingerBands

BINANCE_API = "https://api.binance.com/api/v3"
SYMBOLS = [
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'ADAUSDT',
    'XRPUSDT', 'DOGEUSDT', 'DOTUSDT', 'LINKUSDT', 'MATICUSDT'
]

async def fetch_ohlcv_and_store():
    async with httpx.AsyncClient(timeout=30.0) as client:
        print(f"🔄 [CRAWLER] Start fetching 6 MONTHS HISTORY at {datetime.now()}...")
        
        # 1. Tính thời điểm bắt đầu (3 tháng trước = 90 ngày)
        six_months_ago = datetime.now() - timedelta(days=120)
        start_ts = int(six_months_ago.timestamp() * 1000) # Quy đổi ra miliseconds

        async with async_session_maker() as session:
            for symbol in SYMBOLS:
                try:
                    all_candles = [] # List chứa toàn bộ nến của 1 symbol
                    current_start_time = start_ts
                    
                    print(f" ⏳ Fetching {symbol}...")

                    # 2. Vòng lặp lấy dữ liệu (Pagination)
                    while True:
                        url = f"{BINANCE_API}/klines"
                        # Gọi API với startTime
                        params = {
                            'symbol': symbol, 
                            'interval': '1h', 
                            'limit': 1000, 
                            'startTime': current_start_time
                        }
                        
                        resp = await client.get(url, params=params)
                        data = resp.json()
                        
                        if not isinstance(data, list) or len(data) == 0:
                            break

                        all_candles.extend(data)
                        
                        # Lấy thời gian đóng nến cuối cùng + 1ms để làm startTime cho lần sau
                        last_close_time = data[-1][6]
                        current_start_time = last_close_time + 1
                        
                        # Nếu lấy ít hơn 1000 nến nghĩa là đã đến hiện tại -> Dừng
                        if len(data) < 1000:
                            break

                    print(f"    -> Got total {len(all_candles)} candles for {symbol}")

                    if not all_candles:
                        continue

                    # 3. Tạo DataFrame từ dữ liệu đã gộp
                    df = pd.DataFrame(all_candles, columns=[
                        'open_time', 'open', 'high', 'low', 'close', 'volume', 
                        'close_time', 'qav', 'num', 'taker_base', 'taker_quote', 'ignore'
                    ])
                    cols = ['open', 'high', 'low', 'close', 'volume']
                    df[cols] = df[cols].astype(float)
                    
                    # 4. Tính Indicators (Code cũ của bạn giữ nguyên đoạn này)
                    df['rsi'] = RSIIndicator(df['close'], window=14).rsi()
                    
                    macd = MACD(df['close'])
                    df['macd'] = macd.macd()
                    df['macd_signal'] = macd.macd_signal()
                    
                    bb = BollingerBands(df['close'])
                    df['bb_upper'] = bb.bollinger_hband()
                    df['bb_lower'] = bb.bollinger_lband()
                    
                    df['ema_50'] = EMAIndicator(df['close'], window=50).ema_indicator()
                    df['ema_200'] = EMAIndicator(df['close'], window=200).ema_indicator()

                    # 5. Chuẩn bị Insert
                    records_to_insert = []
                    for index, row in df.iterrows():
                        # Timestamp từ ms -> datetime
                        timestamp = datetime.fromtimestamp(row['open_time'] / 1000)
                        
                        if pd.isna(row['ema_200']): 
                            continue

                        record = {
                            "symbol": symbol,
                            "timestamp": timestamp,
                            "open": row['open'],
                            "high": row['high'],
                            "low": row['low'],
                            "close": row['close'],
                            "volume": row['volume'],
                            "rsi": row['rsi'] if not pd.isna(row['rsi']) else None,
                            "macd": row['macd'] if not pd.isna(row['macd']) else None,
                            "macd_signal": row['macd_signal'] if not pd.isna(row['macd_signal']) else None,
                            "bb_upper": row['bb_upper'] if not pd.isna(row['bb_upper']) else None,
                            "bb_lower": row['bb_lower'] if not pd.isna(row['bb_lower']) else None,
                            "ema_50": row['ema_50'] if not pd.isna(row['ema_50']) else None,
                            "ema_200": row['ema_200'] if not pd.isna(row['ema_200']) else None
                        }
                        records_to_insert.append(record)

                    # 6. Bulk Upsert (Giữ nguyên)
                    if records_to_insert:
                        # Chia nhỏ batch insert nếu quá lớn (PostgreSQL giới hạn parameters)
                        # 6 tháng 1h ~ 4300 dòng, insert 1 lần vẫn ổn, nhưng chia chunk cho an toàn
                        chunk_size = 1000
                        for i in range(0, len(records_to_insert), chunk_size):
                            batch = records_to_insert[i:i + chunk_size]
                            
                            stmt = insert(MarketData).values(batch)
                            stmt = stmt.on_conflict_do_update(
                                index_elements=['symbol', 'timestamp'],
                                set_={
                                    "close": stmt.excluded.close,
                                    "volume": stmt.excluded.volume,
                                    "rsi": stmt.excluded.rsi,
                                    "macd": stmt.excluded.macd,
                                    "macd_signal": stmt.excluded.macd_signal,
                                    "bb_upper": stmt.excluded.bb_upper,
                                    "bb_lower": stmt.excluded.bb_lower,
                                    "ema_50": stmt.excluded.ema_50,
                                    "ema_200": stmt.excluded.ema_200
                                }
                            )
                            await session.execute(stmt)
                        
                        print(f"    ✅ {symbol}: Saved {len(records_to_insert)} candles.")

                except Exception as e:
                    print(f"    ❌ Error {symbol}: {e}")
            
            await session.commit()
            print("💾 6-Month History Updated.")