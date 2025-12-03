FROM python:3.9-slim

WORKDIR /app

# 1. Cài đặt thư viện
COPY prediction/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Copy module database dùng chung
COPY database /app/database

# 3. Copy code prediction
COPY prediction /app/prediction

# 4. Set Python Path
ENV PYTHONPATH="${PYTHONPATH}:/app"

# 5. Chạy file main
CMD ["python", "prediction/main.py"]