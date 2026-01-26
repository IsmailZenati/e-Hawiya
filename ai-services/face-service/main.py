"""
Face Service: embedding extraction and 1:1 comparison.

Security & privacy (comments only):
- Never store raw face images; process in memory and discard.
- Embeddings should be encrypted at rest (placeholder in storage/DB layer).
"""

import os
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
    # Never store raw face images; only process in memory (see README).
    embedding, face_detected = get_embedding(raw, force_face_detected=force_face_detected)

    if not face_detected:
        return EmbedResponse(
            embedding=[],
            face_detected=False,
            embedding_dim=EMBEDDING_DIM,
            model=MODEL_NAME,
            version=MODEL_VERSION,
        )

    return EmbedResponse(
        embedding=embedding,
        face_detected=True,
        embedding_dim=EMBEDDING_DIM,
        model=MODEL_NAME,
        version=MODEL_VERSION,
    )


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
