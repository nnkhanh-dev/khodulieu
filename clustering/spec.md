Service Clustering (Gom nhóm) này đóng vai trò rất quan trọng trong việc "hiểu" thị trường thay vì chỉ nhìn giá. Dưới đây là giải thích chi tiết chức năng, cách kiểm tra và ý tưởng vẽ biểu đồ cho Frontend.

1. Chức năng: Nó làm gì? (What does it do?)
Nó sử dụng thuật toán trí tuệ nhân tạo K-Means (Unsupervised Learning) để tự động chia các đồng coin thành các nhóm dựa trên hành vi của chúng, thay vì dựa trên tên gọi.

Đầu vào: Nó đọc volatility (độ biến động) và rsi_avg (sức mạnh mua bán) từ bảng phân tích.

Xử lý: Nó tìm ra các đồng coin có chỉ số gần giống nhau và gom lại.

Đầu ra: Nó gắn nhãn cho coin:

Low Risk / Stable: Các coin ít biến động, giá đi ngang hoặc tăng trưởng bền vững (Ví dụ: Stablecoin, BTC lúc sideway).

Medium Risk: Các coin top, biến động vừa phải.

High Risk / Volatile: Các coin đang "bão giá", tăng giảm giật cục mạnh (Meme coin, coin rác, hoặc coin đang có tin tức sốc).

👉 Giá trị: Giúp nhà đầu tư biết ngay coin nào đang "nguy hiểm" để tránh, hoặc coin nào đang "lướt sóng" ngon để nhảy vào.

2. Cách kiểm tra: Nó có hoạt động không?
Cách 1: Xem Log (Nhanh nhất)
Mở terminal và gõ:

Bash

docker-compose logs -f clustering
Bạn sẽ thấy nó in ra danh sách các nhóm. Ví dụ:

👉 High Risk / Volatile: DOGE, PEPE, SOL (Nghĩa là 3 con này đang giật rất mạnh).

Cách 2: Soi vào Database (Chính xác nhất)
Vào PostgreSQL kiểm tra bảng coin_clusters:

Bash

# 1. Đăng nhập DB
docker exec -it system_db psql -U user -d binance-data

# 2. Query dữ liệu mới nhất
SELECT created_at, cluster_name, symbols_list FROM coin_clusters ORDER BY created_at DESC LIMIT 3;
Kết quả mong đợi:

Plaintext

         created_at         |       cluster_name       |   symbols_list   
----------------------------+--------------------------+------------------
 2025-11-29 22:50:00.123456 | High Risk / Volatile     | DOGE,SHIB,SOL
 2025-11-29 22:50:00.123456 | Medium Risk              | ETH,BNB,ADA
 2025-11-29 22:50:00.123456 | Low Risk / Stable        | BTC,USDT
3. Dữ liệu này làm Chart gì trên Frontend? (Visualization)
Dữ liệu gom nhóm này cực kỳ thích hợp để vẽ các biểu đồ phân tích thị trường chuyên sâu (Dashboard).

📊 Chart 1: Scatter Plot (Biểu đồ phân tán) - Hay nhất cho Clustering
Mô tả: Mỗi đồng coin là một chấm tròn trên biểu đồ.

Trục X: Độ biến động (Volatility).

Trục Y: Chỉ số RSI trung bình.

Màu sắc: Mỗi nhóm (Cluster) một màu (VD: Đỏ = High Risk, Xanh = Safe).

Tác dụng: Nhìn vào biết ngay con nào đang "lạc loài" hoặc con nào đang rủi ro cao nhất.

🍰 Chart 2: Pie Chart (Biểu đồ tròn) - Phân bổ thị trường
Mô tả: Tỷ lệ phần trăm số lượng coin trong mỗi nhóm rủi ro.

Ví dụ: "Thị trường hôm nay: 60% Rủi ro cao, 30% Trung bình, 10% An toàn".

Tác dụng: Cho biết tâm lý chung của thị trường đang hưng phấn (High Risk nhiều) hay sợ hãi (Stable nhiều).

📋 Chart 3: Risk Table (Bảng phân loại)
Mô tả: 3 cột danh sách.

Cột 1 (An toàn): List các coin Stable.

Cột 2 (Trung bình): List các coin Medium.

Cột 3 (Mạo hiểm): List các coin High Risk.

Tác dụng: Giúp người dùng lọc coin theo khẩu vị rủi ro để trade.

💡 Bước tiếp theo của bạn là gì?
Hiện tại Backend của bạn đã hoàn hảo:

Crawler lấy dữ liệu ➡️ Database.

Analysis tính toán chỉ số ➡️ Database.

Clustering đọc chỉ số, chia nhóm ➡️ Database.

Prediction dự đoán giá ➡️ File Model & Database.