1. Cái này phân tích cái gì? (Giải thích Logic Code)
   Trong file main.py bạn vừa chạy, nó thực hiện 5 phân tích cốt lõi cho mỗi đồng coin dựa trên dữ liệu 24 giờ qua:

Độ biến động (Volatility):

Code: volatility = df['close'].std()

Ý nghĩa: Đo lường sự "rung lắc" của giá.

Hiểu đơn giản: Số càng to thì giá giật càng mạnh (Rủi ro cao). Số nhỏ là giá đi ngang ổn định.

Xu hướng (Trend):

Code: So sánh current_price với ma_price (Trung bình giá 24h).

Logic:

Nếu giá hiện tại > giá trung bình + 0.5% => UPTREND (Đang tăng).

Nếu giá hiện tại < giá trung bình - 0.5% => DOWNTREND (Đang giảm).

Còn lại => SIDEWAY (Đi ngang).

Sức mạnh thị trường (RSI Avg):

Code: rsi_avg = df['rsi'].mean()

Ý nghĩa: Cho biết lực mua/bán trung bình trong ngày.

Hiểu đơn giản: > 70 là quá mua (nóng), < 30 là quá bán (lạnh).

Thanh khoản (Avg Volume):

Code: avg_volume = df['volume'].mean()

Ý nghĩa: Tiền đổ vào coin này nhiều hay ít.

Phân loại (Category):

Code: Hàm get_category(symbol)

Ý nghĩa: Gắn nhãn cho coin (Ví dụ: BTC là "Layer 1", DOGE là "Meme"). Giúp bạn lọc coin theo nhóm sở thích.

2. Kiểm tra bằng cách nào? (Cách xem kết quả)
   Có 2 cách để kiểm tra xem "ông thần" phân tích này có đang làm việc không.

Cách 1: Xem Log chạy trực tiếp (Nhanh nhất)
Mở terminal và gõ lệnh xem log của riêng service này:

Bash

docker-compose logs -f data-analysis
✅ Kết quả thành công: Bạn sẽ thấy dòng chữ chạy liên tục kiểu như này:

Plaintext

📊 [ANALYSIS] Bắt đầu phân tích thị trường...
-> BTCUSDT (Layer 1): UPTREND | Vol: 120.50 | RSI: 55.2
-> ETHUSDT (Layer 1): SIDEWAY | Vol: 15.30 | RSI: 48.1
-> DOGEUSDT (Meme): DOWNTREND | Vol: 0.02 | RSI: 30.5
💾 Đã lưu kết quả phân tích thành công.
💤 Sleeping 300s...
(Nếu thấy log này nghĩa là code Python chạy đúng logic, tính toán ra số và in ra màn hình).

Cách 2: Soi vào Database (Chắc chắn nhất)
Để đảm bảo dữ liệu đã nằm gọn trong ổ cứng (PostgreSQL), hãy vào kiểm tra bảng analysis_results.

Đăng nhập vào DB:

Bash

docker exec -it system_db psql -U user -d binance-data
Gõ lệnh SQL để xem 10 dòng kết quả mới nhất:

SQL

SELECT timestamp, symbol, price_trend, volatility, rsi_avg
FROM analysis_results
ORDER BY timestamp DESC
LIMIT 10;
✅ Kết quả thành công: Bạn sẽ thấy một bảng danh sách các coin kèm theo chữ "UPTREND", "DOWNTREND" và các con số biến động.

⚠️ Nếu không thấy gì (Lỗi thường gặp)
Log báo lỗi "Relation does not exist":

Lý do: Chưa tạo bảng trong Database.

Khắc phục: Chạy lại docker-compose down -v và up như bài trước.

Log báo "Chưa có dữ liệu coin nào":

Lý do: Service data-ingestion (Crawler) chưa chạy xong hoặc chưa lấy được dữ liệu.

Khắc phục: Chờ 1-2 phút cho Crawler lấy đủ data rồi Analysis mới có cái để phân tích.
