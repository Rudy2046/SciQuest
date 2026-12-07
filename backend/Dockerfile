FROM python:3.11-slim

WORKDIR /app

COPY pyproject.toml .
# Plain pip, not uv: uv segfaults when the amd64 image is built under
# emulation on an Apple-silicon Mac (all deps here ship amd64 wheels).
RUN pip install --no-cache-dir -e .

COPY . .

# Apply migrations, then serve.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"]
