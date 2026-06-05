FROM python:3.11-slim AS runner

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    KMP_DUPLICATE_LIB_OK=TRUE

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    build-essential \
    gcc \
    g++ \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    libsm6 \
    libxext6 \
    libxrender1 \
  && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN useradd --create-home --uid 10001 appuser

# Run entrypoint as root so we can chown model-cache volume mounts, then drop to appuser.
USER root
ENTRYPOINT ["/bin/sh", "/app/docker-entrypoint.sh"]

ENV PORT=8004
EXPOSE 8004

CMD ["python", "-m", "uvicorn", "main:app", "--host=0.0.0.0", "--port=8004", "--no-access-log"]
