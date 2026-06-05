# Face Service (ArcFace-ready)

FastAPI microservice for face embedding extraction and **1:1 verification** (compare two embeddings).  
Without **InsightFace** installed, the service uses OpenCV for “face present?” and a **deterministic stub embedding** (hash-seeded Gaussian on the unit sphere). Stub scores are **not identity-grade**—install InsightFace + `buffalo_l` weights for real 1:1 checks.

---

## Endpoints

### POST /face/embed

- **Input:** `multipart/form-data` with `file` (face image).
- **Query:** `force_face_detected` (optional) – stub: override `face_detected`; if omitted, derived from hash.

**Response:**

```json
{
  "embedding": [0.12, -0.05, ...],
  "face_detected": true,
  "embedding_dim": 512,
  "model": "arcface",
  "version": "stub"
}
```

If `face_detected` is false, `embedding` is `[]`.

**cURL:**

```bash
curl -X POST http://localhost:8004/face/embed -F "file=@face.jpg"
curl -X POST "http://localhost:8004/face/embed?force_face_detected=false" -F "file=@face.jpg"
```

### POST /face/compare

- **Input (JSON):** `embeddingA`, `embeddingB` (arrays of floats).

**Response:**

```json
{
  "score": 0.72,
  "match": true,
  "threshold": 0.5
}
```

`match = (score >= threshold)`. Threshold: `config.py` / `FACE_SIMILARITY_THRESHOLD` (default **0.78**). Scores use `(cos+1)/2`; unrelated **stub** pairs cluster near **~0.5**; real ArcFace same-person is usually higher.

**cURL:**

```bash
curl -X POST http://localhost:8004/face/compare \
  -H "Content-Type: application/json" \
  -d '{"embeddingA":[0.1,0.2,...],"embeddingB":[0.12,0.18,...]}'
```

---

## Why embeddings (not images)

- **Privacy and compliance:** Raw face images are PII/biometric. Storing them increases retention, breach impact, and regulatory burden (GDPR, BIPA, etc.).
- **Efficiency:** Embeddings are small (e.g. 512 floats). Easier to index, transmit, and encrypt than images.
- **Irreversibility:** Good embeddings are not meant to be inverted to a face. They support comparison without exposing the original image.

**Practice:** Do not store raw face images. Process in memory and discard. Store only embeddings (and encrypt at rest where required). This service does not persist images; see `main.py` and `arcface_adapter.py` comments.

---

## Why 1:1 verification (not identification)

- **1:1 (verification):** “Is this probe the same person as this reference?” Two embeddings in, one similarity score. Used for: login, document vs selfie, access control.
- **1:N (identification):** “Who is this person in a gallery of N?” One probe vs many references. Scales with N, raises stronger privacy and fairness concerns, and often needs extra legal/ethical controls.

This service is built for **1:1 only** (`/face/compare`). It does not search a gallery or do 1:N. For KYC/document checks, 1:1 (e.g. ID photo vs selfie) is the target use.

---

## How ArcFace will be integrated later

1. **Model**
   - Use ArcFace (e.g. ONNX export from InsightFace/insightface, or a PyTorch/ONNX implementation).
   - Do **not** ship or commit weights. Set paths via env (e.g. `ARCFACE_ONNX_PATH`, `ARCFACE_WEIGHTS_PATH`).

2. **Adapter (`arcface_adapter.py`)**
   - `_load_model()`: in production, load ONNX (`onnxruntime`) or PyTorch and replace the `_LOADED_MODEL` placeholder.
   - `_preprocess()`: decode image → run a detector (MTCNN, RetinaFace, or InsightFace’s) → crop and **align** (e.g. 5‑point) → resize to ArcFace input (e.g. 112×112) → **normalize** (model-specific, e.g. mean/std or [0,1]).
   - `_run_arcface()`: forward pass → L2‑normalize → return `List[float]`.
   - `get_embedding()`: if model is loaded, use preprocess → `_run_arcface`; on detect failure, return `([], False)`.

3. **Pipeline**
   - Image bytes → `_preprocess` → `_run_arcface` → 512‑dim vector.
   - Keep “no face” handling: `face_detected=False`, `embedding=[]`.

4. **Dependencies**
   - Add: `onnxruntime` and/or `torch`, `insightface` (or equivalent), `opencv-python`, `numpy`, `Pillow` as needed. See `requirements.txt` and `arcface_adapter.py` TODOs.

---

## Run

```bash
python -m venv venv
venv\Scripts\activate   # Windows
# source venv/bin/activate  # Linux/macOS
pip install -r requirements.txt
cp .env.example .env    # edit if needed
uvicorn main:app --reload --port 8004
# or: python main.py
```

- `.env`: `PORT`, `FACE_SIMILARITY_THRESHOLD`; optionally `ARCFACE_ONNX_PATH` / `ARCFACE_WEIGHTS_PATH` when you integrate.

---

## Project layout

```
ai-services/face-service/
├── main.py             # FastAPI: /face/embed, /face/compare
├── arcface_adapter.py  # get_embedding, cosine_similarity; TODOs for ArcFace + preprocessing
├── schemas.py          # EmbedResponse, CompareRequest, CompareResponse
├── config.py           # EMBEDDING_DIM, SIMILARITY_THRESHOLD, model paths (TODO)
├── requirements.txt
├── .env.example
├── README.md
└── .gitignore
```

---

## Security & privacy (summary)

- **No storage of raw face images** – process in memory and discard.
- **Embeddings** – encrypt at rest when stored (handled in your DB/storage; placeholder in this service).
- **Weights** – never in repo; load from secured paths (env/config).

---

## Stub behaviour

- **Embedding:** Deterministic 512‑dim vector from SHA256 of image bytes, L2‑normalized.
- **face_detected:** By default, derived from hash (~80% true); overridable with `?force_face_detected=true|false`.
- **Compare:** Cosine similarity of two vectors, mapped to [0,1]; `match = score >= FACE_SIMILARITY_THRESHOLD`.

Replace stubs by wiring `_load_model`, `_preprocess`, and `_run_arcface` in `arcface_adapter.py` as described above.
