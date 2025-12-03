FROM python:3.9-slim

WORKDIR /app

# 1. Cài đặt thư viện
COPY data-ingestion/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Copy module 'database' dùng chung (từ thư mục gốc)
COPY database /app/database

# 3. Copy code của worker này
COPY data-ingestion /app/data_ingestion

# 4. Thiết lập biến môi trường để Python tìm thấy module
ENV PYTHONPATH="${PYTHONPATH}:/app"

# 5. Chạy service
CMD ["python", "data_ingestion/main.py"]