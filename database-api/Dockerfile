FROM python:3.9-slim

WORKDIR /app

# 1. Cài thư viện
COPY database-api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Copy Database Module (Từ thư mục gốc vào container)
COPY database /app/database

# 3. Copy Code API
COPY database-api /app/database-api

# 4. Set Python Path để import được 'database'
ENV PYTHONPATH="${PYTHONPATH}:/app"

# 5. Chạy server uvicorn (Port 8000)
# Lưu ý đường dẫn app: database-api.main:app
CMD ["uvicorn", "database-api.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]