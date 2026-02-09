"""
Face Service: embedding extraction and 1:1 comparison.

Security & privacy (comments only):
- Never store raw face images; process in memory and discard.
- Embeddings should be encrypted at rest (placeholder in storage/DB layer).
"""
# Fix OpenMP / encoding on Windows (set before importing numpy/cv2/insightface)
import os
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
from fastapi import FastAPI, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware

from config import (
    EMBEDDING_DIM,
    MODEL_NAME,
    MODEL_VERSION,
    SIMILARITY_THRESHOLD,
)
from schemas import EmbedResponse, CompareRequest, CompareResponse
from arcface_adapter import get_embedding, cosine_similarity

app = FastAPI(
    title="Face Service",
    description="Face embedding extraction and 1:1 verification (ArcFace-ready)",
    version="1.0.0",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request, call_next):
    """Log every request so we can see if the frontend is hitting this service."""
    method = request.scope.get("method", "?")
    path = request.scope.get("path", "?")
    print(f"[FACE] {method} {path}", flush=True)
    response = await call_next(request)
    return response


@app.get("/")
async def root():
    return {"status": "ok", "service": "face-service"}


@app.post("/face/embed", response_model=EmbedResponse)
async def embed(
    file: UploadFile = File(...),
    force_face_detected: bool | None = Query(None, description="Override face_detected (stub: random if None)"),
):
    """
    Extract face embedding from an image.

    Uses deterministic stub embedding (hash of bytes) when ArcFace is not loaded.
    """
    raw = await file.read()
    file_size = len(raw)
    filename = file.filename or "?"
    print(f"[FACE] POST /face/embed received file_size={file_size} filename={filename}", flush=True)
    try:
        embedding, face_detected = get_embedding(raw, force_face_detected=force_face_detected)
        print(f"[FACE] get_embedding done face_detected={face_detected} embedding_len={len(embedding) if embedding else 0}", flush=True)

        if not face_detected:
            print("[FACE] returning face_detected=False (no face in image)", flush=True)
            return EmbedResponse(
                embedding=[],
                face_detected=False,
                embedding_dim=EMBEDDING_DIM,
                model=MODEL_NAME,
                version=MODEL_VERSION,
            )

        print(f"[FACE] returning face_detected=True embedding_dim={len(embedding)}", flush=True)
        return EmbedResponse(
            embedding=embedding,
            face_detected=True,
            embedding_dim=EMBEDDING_DIM,
            model=MODEL_NAME,
            version=MODEL_VERSION,
        )
    except Exception as e:
        import traceback
        print(f"[FACE] embed error: {e}", flush=True)
        traceback.print_exc()
        raise


@app.post("/face/compare", response_model=CompareResponse)
async def compare(body: CompareRequest):
    """
    1:1 verification: compare two embeddings via cosine similarity.
    match = (score >= threshold). Threshold from config.
    """
    score = cosine_similarity(body.embeddingA, body.embeddingB)
    match = score >= SIMILARITY_THRESHOLD
    return CompareResponse(score=round(score, 4), match=match, threshold=SIMILARITY_THRESHOLD)


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8004))
    uvicorn.run(app, host="0.0.0.0", port=port)
