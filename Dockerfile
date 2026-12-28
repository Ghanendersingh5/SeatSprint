FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY booking.py index.html ./
COPY sample/ sample/
ENV SEAT_DB=/data/bookings.db
VOLUME /data
EXPOSE 8765
CMD ["python","-m","uvicorn","booking:app","--host","0.0.0.0","--port","8765"]
