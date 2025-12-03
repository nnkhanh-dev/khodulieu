import os
import time
import pandas as pd
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sklearn.cluster import KMeans
from database.models import AnalysisResult, CoinCluster

# 1. Cấu hình kết nối DB (Sync Driver)
DATABASE_URL = os.getenv("DATABASE_URL")
if DATABASE_URL and "+asyncpg" in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.replace("+asyncpg", "")

engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)

# Chu kỳ chạy: mặc định 1 ngày (86400s) hoặc lấy từ env
INTERVAL = int(os.getenv("SCHEDULE_INTERVAL", 86400))

def perform_clustering():
    print("🧩 [CLUSTERING] Bắt đầu gom nhóm Coin (K-Means)...")
    session = Session()
    
    try:
        # --- BƯỚC 1: LẤY DỮ LIỆU ĐẦU VÀO ---
        # Lấy dữ liệu phân tích mới nhất (Volatility, RSI...)
        query = "SELECT symbol, volatility, rsi_avg, timestamp FROM analysis_results"
        df = pd.read_sql(query, engine)
        
        if df.empty:
            print("⚠️ Chưa có dữ liệu phân tích (Analysis Results) để gom nhóm.")
            return

        # Lọc lấy bản ghi mới nhất của từng symbol (tránh trùng lặp)
        df = df.sort_values('timestamp', ascending=False).groupby('symbol').head(1)
        
        # Cần ít nhất 3 coin để chia 3 nhóm
        if len(df) < 3:
            print(f"⚠️ Dữ liệu quá ít ({len(df)} coin) để chạy K-Means.")
            return

        # --- BƯỚC 2: CHẠY MODEL (K-MEANS) ---
        # Chọn features để gom nhóm: Độ biến động và RSI
        X = df[['volatility', 'rsi_avg']].fillna(0)
        
        # Khởi tạo model K-Means với 3 cụm (Cluster)
        kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
        df['cluster'] = kmeans.fit_predict(X)
        
        # --- BƯỚC 3: GÁN NHÃN CHO NHÓM (LABELING) ---
        # Tính độ biến động trung bình của từng nhóm để biết nhóm nào là rủi ro cao/thấp
        cluster_stats = df.groupby('cluster')['volatility'].mean().sort_values()
        
        # Map: Nhóm biến động thấp nhất -> Stable, Cao nhất -> High Risk
        sorted_cluster_ids = cluster_stats.index.tolist()
        labels_map = {
            sorted_cluster_ids[0]: "Low Risk / Stable (An toàn)",
            sorted_cluster_ids[1]: "Medium Risk (Trung bình)",
            sorted_cluster_ids[2]: "High Risk / Volatile (Rủi ro cao)"
        }

        # --- BƯỚC 4: LƯU KẾT QUẢ VÀO DB ---
        print("📊 Kết quả gom nhóm:")
        for cluster_id, label_name in labels_map.items():
            # Lấy danh sách coin thuộc nhóm này
            coins = df[df['cluster'] == cluster_id]['symbol'].tolist()
            coins_str = ",".join(coins)
            
            if not coins: continue

            print(f"   👉 {label_name}: {coins_str}")
            
            # Tạo record lưu vào DB
            cluster_record = CoinCluster(
                cluster_id=int(cluster_id),
                cluster_name=label_name,
                symbols_list=coins_str
            )
            session.add(cluster_record)
            
        session.commit()
        print("💾 Đã lưu kết quả Clustering vào Database.")

    except Exception as e:
        session.rollback()
        print(f"❌ Lỗi Clustering: {e}")
    finally:
        session.close()

if __name__ == "__main__":
    print(f"🚀 Clustering Service started. Run every {INTERVAL}s")
    
    # Chờ 15s để các service khác (Ingestion, Analysis) kịp chạy và tạo dữ liệu
    time.sleep(15)
    
    while True:
        perform_clustering()
        print(f"💤 Sleeping {INTERVAL}s...")
        time.sleep(INTERVAL)