FROM python:3.9-slim
WORKDIR /app

# 👇 SỬA DÒNG NÀY: Thêm tên thư mục vào trước
COPY clustering/requirements.txt .  

RUN pip install --no-cache-dir -r requirements.txt

COPY database /app/database
COPY clustering /app/clustering

ENV PYTHONPATH="${PYTHONPATH}:/app"
CMD ["python", "clustering/main.py"]