# Liveness Detection Service (FaceTec 3D–ready)

FastAPI service for liveness detection (image/video). Returns `liveness_score` and `is_live` for use in identity verification. **Stub only:** random scores until FaceTec 3D SDK is integrated.

---

## Endpoints

### POST /liveness/verify

- **Input:** `multipart/form-data` with `file` (image or video).
- **Query:** `async` (optional) – if `1`/`true`, returns `{ task_id }` and processes in background; use `GET /liveness/status/{task_id}` for the result.

**Response (sync, default):**

```json
{
  "liveness_score": 0.72,
  "is_live": true,
  "metadata": {
    "stub": true,
    "message": "FaceTec 3D SDK not integrated; using random stub."
  }
}
```

- `liveness_score`: 0.0–1.0 (stub: random).
- `is_live`: `liveness_score >= LIVENESS_THRESHOLD` (default 0.5).
- `metadata`: optional; stub adds `stub` and `message`.

**Response (async=1):** `{ "task_id": "uuid" }`

**cURL (stubbed):**

```bash
curl -X POST http://localhost:8005/liveness/verify -F "file=@face.jpg"
curl -X POST "http://localhost:8005/liveness/verify?async=1" -F "file=@face.jpg"
```

### GET /liveness/status/{task_id}

For requests made with `?async=1` on `/liveness/verify`.

- **200:** `{ "status": "completed", "liveness_score": 0.72, "is_live": true, "metadata": {...} }` or `{ "status": "pending" }`
- **404:** Task not found or expired (in-memory store; no persistence in stub).

---

## Decision Engine integration

The Decision Engine `/evaluate` accepts `liveness_score` and uses it in the confidence formula:

```
confidence = (ocr × ocr_weight) + (face × face_weight) + (liveness × liveness_weight)
```

Default weights in `rules.json` (Decision Engine):

- `ocr`: 0.3  
- `face`: 0.4  
- **`liveness`: 0.3**

Typical flow:

1. Call `POST /liveness/verify` with the selfie (image or video).
2. Read `liveness_score` from the response (or from `GET /liveness/status/{task_id}` if using `?async=1`).
3. Call Decision Engine `POST /evaluate` with `ocr_score`, `face_score`, and `liveness_score`.

Example `/evaluate` body using liveness from this service:

```json
{
  "ocr_score": 0.95,
  "face_score": 0.88,
  "liveness_score": 0.72
}
```

Weights and thresholds are configurable via Decision Engine `rules.json` and `POST /rules`.

---

## Run

```bash
cd ai-services/liveness-service
python -m venv venv
venv\Scripts\activate   # Windows
# source venv/bin/activate  # Linux/macOS
pip install -r requirements.txt
cp .env.example .env    # optional
uvicorn main:app --reload --port 8005
# or: python main.py
```

Default port: **8005** (override via `PORT` or `.env`).

---

## Configuration

`.env` / environment:

- `PORT` – server port (default `8005`).
- `NODE_ENV` – e.g. `development`.
- `LIVENESS_THRESHOLD` – threshold for `is_live` (default `0.5`). `is_live = (liveness_score >= LIVENESS_THRESHOLD)`.

---

## Stub behaviour

- **liveness_score:** Random in [0, 1].
- **is_live:** `liveness_score >= LIVENESS_THRESHOLD`.
- **metadata:** `{ "stub": true, "message": "..." }`.

---

## FaceTec 3D integration (TODO)

1. **SDK / sample**
   - Obtain FaceTec 3D SDK and sample code from FaceTec.
   - Add the correct package to `requirements.txt` (or vendor-specific install steps).

2. **Replace stub in `main.py`**
   - In `_stub_verify`, replace the random logic with:
     - Decode image/video (e.g. PIL, OpenCV, or SDK helpers).
     - Call FaceTec API or run the SDK (liveness check).
     - Map the SDK result to `liveness_score` (0–1) and a boolean `is_live`.
   - Optionally add `metadata` with raw SDK fields (e.g. `session_id`, `challenge`, `audit_trail`) if needed.

3. **Async and video**
   - For video or heavier work, keep using `?async=1` and `GET /liveness/status/{task_id}`.
   - Replace the in-memory `_task_store` with Redis or a DB for production and set TTL/cleanup.

4. **Env / config**
   - Add FaceTec keys/URLs to `.env` (e.g. `FACETEC_API_KEY`, `FACETEC_API_URL`) and load them in `_stub_verify`’s replacement. Do not commit secrets.

---

## Project layout

```
ai-services/liveness-service/
├── main.py           # FastAPI: /, /liveness/verify, /liveness/status/{task_id}
├── requirements.txt  # FastAPI, uvicorn, python-multipart (FaceTec TODO)
├── .env.example      # PORT, NODE_ENV, LIVENESS_THRESHOLD
├── README.md
└── .gitignore
```

---

## Tests (manual)

```bash
# Sync
curl -X POST http://localhost:8005/liveness/verify -F "file=@face.jpg"

# Async
T=$(curl -s -X POST "http://localhost:8005/liveness/verify?async=1" -F "file=@face.jpg" | jq -r .task_id)
curl "http://localhost:8005/liveness/status/$T"
```

Check that `liveness_score` is in [0, 1] and `is_live` is a boolean. For the Decision Engine, only `liveness_score` is required; `is_live` can be used for extra gating before calling `/evaluate`.
