import asyncio
import os
import time
from database.config import init_db
from data_ingestion.crawler import fetch_ohlcv_and_store

# Lấy thời gian loop từ env
INTERVAL = int(os.getenv("SCHEDULE_INTERVAL", 86400))

async def main():
    print("🚀 Data Ingestion Service Starting...")
    print(f"⏱️ Schedule Interval: {INTERVAL} seconds")
    
    # 1. Đảm bảo bảng Database đã được tạo
    await init_db()
    
    # 2. Vòng lặp Crawler
    while True:
        start_time = time.time()
        
        try:
            await fetch_ohlcv_and_store()
        except Exception as e:
            print(f"🔥 Critical Error in main loop: {e}")
        
        # Tính toán thời gian ngủ để đảm bảo nhịp độ
        elapsed = time.time() - start_time
        sleep_time = max(0, INTERVAL - elapsed)
        
        print(f"💤 Sleeping {sleep_time:.1f}s...")
        await asyncio.sleep(sleep_time)

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("🛑 Service stopped by user.")