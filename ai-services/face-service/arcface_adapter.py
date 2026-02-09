"""
ArcFace adapter: face detection, preprocessing, and embedding extraction.

This module uses the `insightface` FaceAnalysis API (ArcFace under the hood)
when available. If the model cannot be loaded, it falls back to the deterministic
stub implementation so the service keeps working in lightweight environments.

Security & privacy:
- Never store raw face images on disk; we work directly from bytes in memory.
- Embeddings should be stored encrypted at rest (handled in a higher layer).
"""

import hashlib
import os
import struct
from typing import List, Tuple

import numpy as np  # type: ignore
import cv2  # type: ignore

# Optional: insightface requires C++ Build Tools on Windows; service runs in stub mode without it
try:
    import insightface  # type: ignore
except Exception:
    insightface = None  # type: ignore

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
        return None

    model_name = os.getenv("ARCFACE_MODEL_NAME", "buffalo_l")
    ctx_id = int(os.getenv("ARCFACE_CTX_ID", "-1"))  # -1 = CPU

    try:
        app = insightface.app.FaceAnalysis(name=model_name)
        # det_size can be tuned; 640x640 is a common default
        app.prepare(ctx_id=ctx_id, det_size=(640, 640))
        _INSIGHTFACE_APP = app
    except Exception:
        # If model loading fails (missing weights, no GPU, etc.), stay in stub mode.
        _INSIGHTFACE_APP = None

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


def _opencv_face_detected(image_bytes: bytes) -> bool:
    """
    Use OpenCV Haar cascade to detect if at least one face is present.
    Used when InsightFace is not available so we still report real "face vs no face".
    Relaxed params (minSize 20, minNeighbors 4) so more angles/lighting are accepted.
    """
    img = _preprocess(image_bytes)
    if img is None:
        print("[FACE/OpenCV] _preprocess returned None (image decode failed)", flush=True)
        return False
    try:
        haarcascades = getattr(getattr(cv2, "data", None), "haarcascades", None)
        if not haarcascades:
            print("[FACE/OpenCV] haarcascades path not found", flush=True)
            return False
        cascade_path = haarcascades + "haarcascade_frontalface_default.xml"
        face_cascade = cv2.CascadeClassifier(cascade_path)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        # Relaxed: minSize=(20,20), minNeighbors=4, scaleFactor=1.05 for better detection
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=4, minSize=(20, 20))
        found = len(faces) > 0
        print(f"[FACE/OpenCV] face_detected={found} num_faces={len(faces)} image_shape={gray.shape}", flush=True)
        return found
    except Exception as e:
        print(f"[FACE/OpenCV] exception: {e}", flush=True)
        return False


def _run_arcface(image_bgr) -> Tuple[List[float], bool]:
    """
    Run ArcFace forward pass via InsightFace FaceAnalysis.

    Returns:
        (embedding, face_detected)
    """
    app = _load_model()
    if app is None:
        return [], False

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


# -----------------------------------------------------------------------------
# Stub implementation
# -----------------------------------------------------------------------------


def _stub_embed(image_bytes: bytes, force_face_detected: bool | None = None) -> Tuple[List[float], bool]:
    """
    Deterministic fake embedding from hash of image bytes.
    force_face_detected: None = random-like from hash, True/False = override.
    """
    h = hashlib.sha256(image_bytes).digest()
    # Use hash to seed deterministic floats in [0, 1)
    floats: List[float] = []
    for i in range(0, min(len(h) - 4, EMBEDDING_DIM * 4), 4):
        n = struct.unpack("<I", h[i : i + 4])[0]
        floats.append((n % 10000) / 10000.0)
    while len(floats) < EMBEDDING_DIM:
        extra = hashlib.sha256(h + struct.pack("<I", len(floats))).digest()
        for i in range(0, min(len(extra) - 4, (EMBEDDING_DIM - len(floats)) * 4), 4):
            n = struct.unpack("<I", extra[i : i + 4])[0]
            floats.append((n % 10000) / 10000.0)
    emb = floats[:EMBEDDING_DIM]

    # L2-normalize to mimic real embeddings
    norm = sum(x * x for x in emb) ** 0.5
    if norm > 0:
        emb = [x / norm for x in emb]

    if force_face_detected is not None:
        detected = force_face_detected
    else:
        # Simulate: use last byte of hash to decide (deterministic per image)
        detected = (h[-1] % 5) != 0  # ~80% face_detected

    return emb, detected


def get_embedding(image_bytes: bytes, force_face_detected: bool | None = None) -> Tuple[List[float], bool]:
    """
    Extract face embedding from image bytes.

    For production: preprocess -> run ArcFace via InsightFace.
    If model unavailable or fails: use OpenCV face detection + deterministic embedding when face found.
    """
    app = _load_model()
    if app is not None:
        try:
            image_bgr = _preprocess(image_bytes)
            if image_bgr is None:
                print("[FACE] ArcFace path: _preprocess returned None", flush=True)
                return [], False
            emb, detected = _run_arcface(image_bgr)
            if detected and emb and len(emb) == EMBEDDING_DIM:
                print(f"[FACE] ArcFace path: face_detected=True embedding_dim={len(emb)}", flush=True)
                return emb, True
            print(f"[FACE] ArcFace path: face_detected={detected} emb_len={len(emb) if emb else 0}", flush=True)
            return [], False
        except Exception as e:
            print(f"[FACE] ArcFace path failed, falling back to OpenCV: {e}", flush=True)

    # Fallback: OpenCV face detection + deterministic embedding when face found
    if _opencv_face_detected(image_bytes):
        emb, _ = _stub_embed(image_bytes, force_face_detected=True)
        print(f"[FACE] OpenCV path: face_detected=True embedding_dim={len(emb)}", flush=True)
        return emb, True
    print("[FACE] OpenCV path: no face detected", flush=True)
    return [], False


def cosine_similarity(a: List[float], b: List[float]) -> float:
    """Cosine similarity in [0, 1]. L2-normalizes a,b then (cos+1)/2."""
    if len(a) != len(b) or len(a) == 0:
        return 0.0
    na = (sum(x * x for x in a)) ** 0.5
    nb = (sum(x * x for x in b)) ** 0.5
    if na <= 0 or nb <= 0:
        return 0.0
    dot = sum(x * y for x, y in zip(a, b)) / (na * nb)  # cos in [-1,1]
    return max(0.0, min(1.0, (dot + 1.0) / 2.0))
