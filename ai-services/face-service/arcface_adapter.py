"""
ArcFace adapter: face detection, preprocessing, and embedding extraction.

This module uses the `insightface` FaceAnalysis API (ArcFace under the hood)
when available. If the model cannot be loaded, it falls back to the deterministic
stub implementation so the service keeps working in lightweight environments.

Security & privacy:
- Never store raw face images on disk; we work directly from bytes in memory.
- Embeddings should be stored encrypted at rest (handled in a higher layer).
"""

import os
from typing import List, Tuple

import numpy as np  # type: ignore
import cv2  # type: ignore

# InsightFace is required in production (no fallbacks).
try:
    import insightface  # type: ignore
except Exception as e:
    insightface = None  # type: ignore
    _INSIGHTFACE_IMPORT_ERROR = e
else:
    _INSIGHTFACE_IMPORT_ERROR = None

from config import EMBEDDING_DIM, MODEL_NAME, MODEL_VERSION

_INSIGHTFACE_APP = None  # lazily initialised FaceAnalysis instance


def _load_model():
    """
    Lazily load the InsightFace ArcFace model.

    Uses environment variables for configuration when available:
    - ARCFACE_MODEL_NAME (default: \"buffalo_l\")
    - ARCFACE_CTX_ID (default: -1 = CPU)
    """
    global _INSIGHTFACE_APP
    if _INSIGHTFACE_APP is not None:
        return _INSIGHTFACE_APP
    if insightface is None:
        raise RuntimeError(
            "InsightFace is not available (import failed). "
            "Install `insightface` + `onnxruntime` and ensure all system deps are present."
        ) from _INSIGHTFACE_IMPORT_ERROR

    model_name = os.getenv("ARCFACE_MODEL_NAME", "buffalo_l")
    ctx_id = int(os.getenv("ARCFACE_CTX_ID", "-1"))  # -1 = CPU

    try:
        app = insightface.app.FaceAnalysis(name=model_name)
        # det_size can be tuned; 640x640 is a common default
        app.prepare(ctx_id=ctx_id, det_size=(640, 640))
        _INSIGHTFACE_APP = app
    except Exception as e:
        raise RuntimeError(
            f"InsightFace FaceAnalysis failed to initialize (model={model_name}, ctx_id={ctx_id}). "
            "This service is configured for REAL models only; no fallback is allowed."
        ) from e

    return _INSIGHTFACE_APP


def _preprocess(image_bytes: bytes):
    """
    Decode raw image bytes into a BGR image for InsightFace.

    Returns:
        np.ndarray (H,W,3) BGR image, or None if decoding fails.
    """
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        return None
    return img


def _run_arcface(image_bgr) -> Tuple[List[float], bool]:
    """
    Run ArcFace forward pass via InsightFace FaceAnalysis.

    Returns:
        (embedding, face_detected)
    """
    app = _load_model()

    faces = app.get(image_bgr)
    if not faces:
        return [], False

    # Take the most prominent face
    emb = faces[0].embedding
    if emb is None or emb.size == 0:
        return [], False

    emb = emb.astype("float32")
    # Ensure L2-normalized embedding
    norm = float(np.linalg.norm(emb))
    if norm > 0:
        emb = emb / norm

    embedding_list = emb.tolist()

    # If the underlying model dim differs, we trim/pad to EMBEDDING_DIM
    if len(embedding_list) > EMBEDDING_DIM:
        embedding_list = embedding_list[:EMBEDDING_DIM]
    elif len(embedding_list) < EMBEDDING_DIM:
        # Pad with zeros (rare in practice for ArcFace which is 512-dim)
        embedding_list = embedding_list + [0.0] * (EMBEDDING_DIM - len(embedding_list))

    return embedding_list, True


def get_embedding(image_bytes: bytes, force_face_detected: bool | None = None) -> Tuple[List[float], bool, str]:
    """
    Extract face embedding from image bytes.

    Returns (embedding, face_detected, version_tag).
    For production: install insightface + weights so version_tag is a real ArcFace build.
    """
    # force_face_detected exists only for stub/testing. Real-model-only mode ignores it.
    # Fail fast if InsightFace cannot initialize (production policy: no fallbacks).
    _load_model()

    image_bgr = _preprocess(image_bytes)
    if image_bgr is None:
        print("[FACE] _preprocess returned None (image decode failed)", flush=True)
        return [], False, "decode-failed"

    emb, detected = _run_arcface(image_bgr)
    if detected and emb and len(emb) == EMBEDDING_DIM:
        print(f"[FACE] ArcFace active: face_detected=True embedding_dim={len(emb)}", flush=True)
        return emb, True, MODEL_VERSION

    print(f"[FACE] ArcFace active: face_detected={detected} emb_len={len(emb) if emb else 0}", flush=True)
    return [], False, MODEL_VERSION


def cosine_similarity(a: List[float], b: List[float]) -> float:
    """
    Map L2-normalized cosine similarity to [0, 1]: score = (cos + 1) / 2.
    Identical faces → ~1.0; unrelated faces with random-ish unit vectors often sit near ~0.5–0.65,
    so thresholds should be >0.65 for document-vs-selfie checks (see FACE_SIMILARITY_THRESHOLD).
    """
    if len(a) != len(b) or len(a) == 0:
        return 0.0
    na = (sum(x * x for x in a)) ** 0.5
    nb = (sum(x * x for x in b)) ** 0.5
    if na <= 0 or nb <= 0:
        return 0.0
    dot = sum(x * y for x, y in zip(a, b)) / (na * nb)  # cos in [-1,1]
    return max(0.0, min(1.0, (dot + 1.0) / 2.0))
