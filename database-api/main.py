import os
import sys
import time
from datetime import datetime, timedelta
from typing import List, Optional

import httpx
import pandas as pd
import numpy as np
from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, create_engine, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy.dialects.postgresql import insert

# Machine Learning & Technical Analysis Imports
import ta
from ta.momentum import RSIIndicator
from ta.trend import MACD, EMAIndicator
from ta.volatility import BollingerBands
from sklearn.cluster import KMeans

# --- SETUP PATH & IMPORTS ---
# Add parent directory to sys.path to import from database module
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import Database Config & Models from shared folder
from database.config import async_session_maker, engine
from database.models import MarketData, AnalysisResult, CoinCluster, PredictionLog

# Import Response Schemas
from .schemas import MarketDataResponse, AnalysisResponse, ClusterResponse, PredictionResponse

# --- CONSTANTS ---
BINANCE_API = "https://api.binance.com/api/v3"
SYMBOLS = [
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'ADAUSDT',
    'XRPUSDT', 'DOGEUSDT', 'DOTUSDT', 'LINKUSDT', 'MATICUSDT'
]

COIN_CATEGORIES = {
    'Layer 1': ['BTC', 'ETH', 'SOL', 'ADA', 'DOT', 'AVAX', 'BNB', 'MATIC'],
    'DeFi': ['UNI', 'LINK', 'AAVE', 'MKR'],
    'Meme': ['DOGE', 'SHIB', 'PEPE'],
    'Exchange': ['BNB', 'KCS', 'HT'],
    'Other': []
}

# --- SYNC DATABASE CONNECTION (For Pandas) ---
DATABASE_URL_SYNC = os.getenv("DATABASE_URL")
if DATABASE_URL_SYNC and "+asyncpg" in DATABASE_URL_SYNC:
    DATABASE_URL_SYNC = DATABASE_URL_SYNC.replace("+asyncpg", "")
sync_engine = create_engine(DATABASE_URL_SYNC)
SyncSession = sessionmaker(bind=sync_engine)


# ==================================================================
# CORE LOGIC FUNCTIONS (Async Wrappers)
# ==================================================================

def get_category(symbol_pair):
    symbol = symbol_pair.replace("USDT", "")
    for category, coins in COIN_CATEGORIES.items():
        if symbol in coins:
            return category
    return "Other"

async def fetch_ohlcv_and_store():
    """Hàm lõi: Cào dữ liệu 3 tháng từ Binance và lưu vào DB"""
    async with httpx.AsyncClient(timeout=30.0) as client:
        print(f"🔄 [CRAWLER] Start fetching 3 MONTHS HISTORY at {datetime.now()}...")
        six_months_ago = datetime.now() - timedelta(days=90)
        start_ts = int(six_months_ago.timestamp() * 1000)

        async with async_session_maker() as session:
            for symbol in SYMBOLS:
                try:
                    all_candles = []
                    current_start_time = start_ts
                    print(f" ⏳ Fetching {symbol}...")

                    while True:
                        url = f"{BINANCE_API}/klines"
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
                        last_close_time = data[-1][6]
                        current_start_time = last_close_time + 1
                        if len(data) < 1000:
                            break

                    if not all_candles:
                        continue

                    # Process DataFrame
                    df = pd.DataFrame(all_candles, columns=[
                        'open_time', 'open', 'high', 'low', 'close', 'volume',
                        'close_time', 'qav', 'num', 'taker_base', 'taker_quote', 'ignore'
                    ])
                    cols = ['open', 'high', 'low', 'close', 'volume']
                    df[cols] = df[cols].astype(float)

                    # Indicators
                    df['rsi'] = RSIIndicator(df['close'], window=14).rsi()
                    macd = MACD(df['close'])
                    df['macd'] = macd.macd()
                    df['macd_signal'] = macd.macd_signal()
                    bb = BollingerBands(df['close'])
                    df['bb_upper'] = bb.bollinger_hband()
                    df['bb_lower'] = bb.bollinger_lband()
                    df['ema_50'] = EMAIndicator(df['close'], window=50).ema_indicator()
                    df['ema_200'] = EMAIndicator(df['close'], window=200).ema_indicator()

                    records_to_insert = []
                    for index, row in df.iterrows():
                        timestamp = datetime.fromtimestamp(row['open_time'] / 1000)
                        if pd.isna(row['ema_200']): continue

                        record = {
                            "symbol": symbol, "timestamp": timestamp,
                            "open": row['open'], "high": row['high'], "low": row['low'], "close": row['close'], "volume": row['volume'],
                            "rsi": row['rsi'] if not pd.isna(row['rsi']) else None,
                            "macd": row['macd'] if not pd.isna(row['macd']) else None,
                            "macd_signal": row['macd_signal'] if not pd.isna(row['macd_signal']) else None,
                            "bb_upper": row['bb_upper'] if not pd.isna(row['bb_upper']) else None,
                            "bb_lower": row['bb_lower'] if not pd.isna(row['bb_lower']) else None,
                            "ema_50": row['ema_50'] if not pd.isna(row['ema_50']) else None,
                            "ema_200": row['ema_200'] if not pd.isna(row['ema_200']) else None
                        }
                        records_to_insert.append(record)

                    if records_to_insert:
                        chunk_size = 1000
                        for i in range(0, len(records_to_insert), chunk_size):
                            batch = records_to_insert[i:i + chunk_size]
                            stmt = insert(MarketData).values(batch)
                            stmt = stmt.on_conflict_do_update(
                                index_elements=['symbol', 'timestamp'],
                                set_={
                                    "close": stmt.excluded.close, "volume": stmt.excluded.volume,
                                    "rsi": stmt.excluded.rsi, "macd": stmt.excluded.macd,
                                    "macd_signal": stmt.excluded.macd_signal, "bb_upper": stmt.excluded.bb_upper,
                                    "bb_lower": stmt.excluded.bb_lower, "ema_50": stmt.excluded.ema_50,
                                    "ema_200": stmt.excluded.ema_200
                                }
                            )
                            await session.execute(stmt)
                    print(f"    ✅ {symbol}: Saved {len(records_to_insert)} candles.")

                except Exception as e:
                    print(f"    ❌ Error {symbol}: {e}")

            await session.commit()
            print("💾 6-Month History Updated.")

async def analyze_market():
    """Hàm lõi: Phân tích xu hướng (Analysis)"""
    print("📊 [ANALYSIS] Bắt đầu phân tích thị trường...")
    session = SyncSession()
    try:
        symbols_df = pd.read_sql("SELECT DISTINCT symbol FROM market_data", sync_engine)
        symbols = symbols_df['symbol'].tolist()

        if not symbols: return

        for symbol in symbols:
            query = f"SELECT close, volume, rsi FROM market_data WHERE symbol = '{symbol}' ORDER BY timestamp DESC LIMIT 24"
            df = pd.read_sql(query, sync_engine)
            if len(df) < 5: continue

            volatility = df['close'].std()
            avg_volume = df['volume'].mean()
            rsi_avg = df['rsi'].mean()
            current_price = df.iloc[0]['close']
            ma_price = df['close'].mean()

            trend = "SIDEWAY"
            if current_price > ma_price * 1.005: trend = "UPTREND"
            elif current_price < ma_price * 0.995: trend = "DOWNTREND"

            analysis_record = AnalysisResult(
                symbol=symbol,
                volatility=float(volatility) if not pd.isna(volatility) else 0.0,
                avg_volume=float(avg_volume) if not pd.isna(avg_volume) else 0.0,
                price_trend=trend,
                rsi_avg=float(rsi_avg) if not pd.isna(rsi_avg) else 0.0
            )
            session.add(analysis_record)
        
        session.commit()
        print("💾 Đã lưu kết quả phân tích.")
    except Exception as e:
        session.rollback()
        print(f"❌ Lỗi Analysis: {e}")
    finally:
        session.close()

async def perform_clustering():
    """Hàm lõi: Gom nhóm Coin (Clustering)"""
    print("🧩 [CLUSTERING] Bắt đầu gom nhóm Coin...")
    session = SyncSession()
    try:
        query = "SELECT symbol, volatility, rsi_avg, timestamp FROM analysis_results"
        df = pd.read_sql(query, sync_engine)
        if df.empty: return

        df = df.sort_values('timestamp', ascending=False).groupby('symbol').head(1)
        if len(df) < 3: return

        X = df[['volatility', 'rsi_avg']].fillna(0)
        kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
        df['cluster'] = kmeans.fit_predict(X)
        
        cluster_stats = df.groupby('cluster')['volatility'].mean().sort_values()
        sorted_cluster_ids = cluster_stats.index.tolist()
        
        labels_map = {
            sorted_cluster_ids[0]: "Low Risk / Stable (An toàn)",
            sorted_cluster_ids[1]: "Medium Risk (Trung bình)",
            sorted_cluster_ids[2]: "High Risk / Volatile (Rủi ro cao)"
        }

        for cluster_id, label_name in labels_map.items():
            coins = df[df['cluster'] == cluster_id]['symbol'].tolist()
            coins_str = ",".join(coins)
            if not coins: continue
            
            cluster_record = CoinCluster(
                cluster_id=int(cluster_id), cluster_name=label_name, symbols_list=coins_str
            )
            session.add(cluster_record)
            
        session.commit()
        print("💾 Đã lưu kết quả Clustering.")
    except Exception as e:
        session.rollback()
        print(f"❌ Lỗi Clustering: {e}")
    finally:
        session.close()

# ==================================================================
# FASTAPI APP SETUP
# ==================================================================

app = FastAPI(title="Crypto Data API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

async def get_db():
    async with async_session_maker() as session:
        yield session

# ==================================================================
# API ENDPOINTS (GET)
# ==================================================================

@app.get("/")
async def root():
    return {"status": "ok", "message": "Data Pipeline API is running 🚀"}

@app.get("/api/market/{symbol}", response_model=List[MarketDataResponse])
async def get_market_history(symbol: str, limit: int = 100, timeframe: Optional[str] = None, db: AsyncSession = Depends(get_db)):
    try:
        query = select(MarketData).where(MarketData.symbol == symbol.upper()).order_by(MarketData.timestamp.desc())
        if timeframe:
            now = datetime.utcnow()
            days_map = {'D': 1, 'W': 7, 'M': 30}
            if timeframe.upper() in days_map:
                query = query.where(MarketData.timestamp >= now - timedelta(days=days_map[timeframe.upper()]))
        
        result = await db.execute(query.limit(limit))
        data = result.scalars().all()
        if not data: raise HTTPException(status_code=404, detail="Symbol not found")
        return data[::-1]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/market/{symbol}/stats")
async def get_additional_market_stats(symbol: str, db: AsyncSession = Depends(get_db)):
    try:
        query = select(MarketData).where(MarketData.symbol == symbol.upper()).order_by(MarketData.timestamp.desc()).limit(100)
        result = await db.execute(query)
        data = result.scalars().all()
        if not data: raise HTTPException(status_code=404, detail="Symbol not found")

        closes = [d.close for d in data[::-1]]
        volumes = [d.volume for d in data[::-1]]
        
        volatility = 0
        if len(closes) > 1:
            returns = [(closes[i] - closes[i-1]) / closes[i-1] for i in range(1, len(closes))]
            volatility = pd.Series(returns).std() * 100

        avg_volume = sum(volumes) / len(volumes) if volumes else 0
        current_price = closes[-1] if closes else 0
        rsis = [d.rsi for d in data if d.rsi is not None]
        avg_rsi = sum(rsis) / len(rsis) if rsis else None

        return {
            "symbol": symbol.upper(),
            "volatility_percent": round(volatility, 2),
            "average_volume": round(avg_volume, 2),
            "estimated_market_cap": round(current_price * 19000000, 2),
            "average_rsi": round(avg_rsi, 2) if avg_rsi else None,
            "current_price": round(current_price, 2),
            "price_change_24h": round((closes[-1] - closes[0]) / closes[0] * 100, 2) if len(closes) > 1 else 0
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/analysis/latest", response_model=List[AnalysisResponse])
async def get_latest_analysis(db: AsyncSession = Depends(get_db)):
    query = select(AnalysisResult).order_by(AnalysisResult.timestamp.desc()).limit(50)
    result = await db.execute(query)
    data = result.scalars().all()
    seen = set()
    unique = []
    for item in data:
        if item.symbol not in seen:
            unique.append(item)
            seen.add(item.symbol)
    return unique

@app.get("/api/clusters/latest", response_model=List[ClusterResponse])
async def get_latest_clusters(db: AsyncSession = Depends(get_db)):
    query = select(CoinCluster).order_by(CoinCluster.created_at.desc()).limit(3)
    result = await db.execute(query)
    return result.scalars().all()

@app.get("/api/predictions/latest", response_model=List[PredictionResponse])
async def get_latest_predictions(db: AsyncSession = Depends(get_db)):
    query = select(PredictionLog).order_by(PredictionLog.timestamp.desc()).limit(20)
    result = await db.execute(query)
    data = result.scalars().all()
    seen = set()
    unique = []
    for p in data:
        if p.symbol not in seen:
            unique.append(p)
            seen.add(p.symbol)
    return unique

@app.get("/api/analytics/trend/{symbol}")
async def get_trend_analysis(symbol: str, timeframe: str = "W"):
    try:
        query = f"SELECT timestamp, close FROM market_data WHERE symbol = '{symbol}' ORDER BY timestamp ASC"
        df = pd.read_sql(query, sync_engine, parse_dates=['timestamp'])
        if len(df) < 30: return {"error": "Not enough data"}

        df.set_index('timestamp', inplace=True)
        df_resampled = df.resample(timeframe).mean().dropna()
        
        window = 3 if len(df_resampled) < 20 else 5
        df_resampled['trend'] = df_resampled['close'].rolling(window=window, center=True).mean()
        df_resampled['seasonal'] = df_resampled['close'] - df_resampled['trend']
        df_resampled.fillna(method='bfill', inplace=True)
        df_resampled.fillna(method='ffill', inplace=True)
        
        result = []
        for time_idx, row in df_resampled.iterrows():
            result.append({
                "time": time_idx.strftime('%Y-%m-%d'),
                "original": row['close'],
                "trend": row['trend'],
                "seasonal": row['seasonal']
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/analytics/correlation/{symbol}")
async def get_correlation(symbol: str):
    try:
        query = f"SELECT close, volume, rsi, macd FROM market_data WHERE symbol = '{symbol}' ORDER BY timestamp DESC LIMIT 500"
        df = pd.read_sql(query, sync_engine)
        if df.empty: return []

        corr_matrix = df.corr()
        heatmap_data = []
        columns = corr_matrix.columns.tolist()
        
        for col_x in columns:
            for col_y in columns:
                heatmap_data.append({
                    "x": col_x.upper(), "y": col_y.upper(), "value": round(corr_matrix.loc[col_x, col_y], 2)
                })
        return heatmap_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/symbols", response_model=List[str])
async def get_all_symbols(db: AsyncSession = Depends(get_db)):
    query = select(MarketData.symbol).distinct().order_by(MarketData.symbol.asc())
    result = await db.execute(query)
    return [row[0] for row in result.fetchall()]

# ==================================================================
# NEW API TRIGGERS (MANUAL UPDATE)
# ==================================================================

@app.post("/api/trigger/crawl")
async def trigger_crawl_data(background_tasks: BackgroundTasks):
    """
    📌 Trigger crawling dữ liệu (chạy ngầm).
    """
    background_tasks.add_task(fetch_ohlcv_and_store)
    return {
        "status": "processing", 
        "message": "Đang tiến hành cào dữ liệu mới. Quá trình này có thể mất vài phút."
    }

@app.post("/api/trigger/analyze")
async def trigger_analyze_full(background_tasks: BackgroundTasks):
    """
    📌 Trigger phân tích & gom nhóm (chạy ngầm).
    Quy trình: Analysis -> Clustering.
    """
    async def run_pipeline():
        print("🚀 [PIPELINE] Bắt đầu phân tích & gom nhóm thủ công...")
        await analyze_market()
        await perform_clustering()
        print("✅ [PIPELINE] Hoàn tất.")

    background_tasks.add_task(run_pipeline)
    return {
        "status": "processing", 
        "message": "Đang chạy phân tích và gom nhóm. Kết quả sẽ sớm được cập nhật."
    }


@app.get("/api/check/marketdata")
async def check_marketdata(db: AsyncSession = Depends(get_db)):
    """Check whether `market_data` table has any rows."""
    try:
        res = await db.execute(select(func.count()).select_from(MarketData))
        count = res.scalar_one()
        return {"table": "market_data", "has_data": count > 0, "count": int(count)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/check/analysis")
async def check_analysis_results(db: AsyncSession = Depends(get_db)):
    """Check whether `analysis_results` table has any rows."""
    try:
        res = await db.execute(select(func.count()).select_from(AnalysisResult))
        count = res.scalar_one()
        return {"table": "analysis_results", "has_data": count > 0, "count": int(count)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))