FROM python:3.9-slim

WORKDIR /app

# 1. Cài đặt thư viện
COPY data-analysis/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Copy module database dùng chung (QUAN TRỌNG)
COPY database /app/database

# 3. Copy code của service analysis
COPY data-analysis /app/data-analysis

# 4. Thiết lập biến môi trường để Python tìm thấy module
ENV PYTHONPATH="${PYTHONPATH}:/app"

# 5. Chạy file main
CMD ["python", "data-analysis/main.py"]