FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --system --uid 10001 tradesync \
    && install -d -o tradesync -g tradesync -m 0700 /data/evidence
COPY alembic.ini .
COPY migrations ./migrations
COPY tradesync ./tradesync

USER tradesync
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn tradesync.main:app --host 0.0.0.0 --port 8000"]
