"""
ArcFace adapter: face detection, preprocessing, and embedding extraction.

TODO: Replace stubs with real ArcFace (ONNX or PyTorch). Do NOT download
or bundle model weights in this repo.

Security & privacy (comments only):
- Never store raw face images; process and discard or pass through memory only.
- Embeddings should be encrypted at rest (placeholder; implement in storage layer).
"""

import hashlib
import struct
from typing import List, Tuple

from config import EMBEDDING_DIM, MODEL_NAME, MODEL_VERSION

# -----------------------------------------------------------------------------
# Model loading (TODO)
# -----------------------------------------------------------------------------
# Load ArcFace ONNX:
#   import onnxruntime as ort
#   session = ort.InferenceSession(ARCFACE_ONNX_PATH, ...)
#
# Or PyTorch:
#   from insightface.app import FaceAnalysis  # or custom ArcFace impl
#   app = FaceAnalysis(name='buffalo_l', providers=['CUDAExecutionProvider', 'CPUExecutionProvider'])
#   app.prepare(ctx_id=0, det_size=(640, 640))
#
# Set ARCFACE_WEIGHTS_PATH / ARCFACE_ONNX_PATH via config or env; never in repo.
# -----------------------------------------------------------------------------

_LOADED_MODEL = None  # Placeholder for ort.InferenceSession or similar


def _load_model():  # noqa: D401
    """TODO: Load ArcFace ONNX or PyTorch model. Return None for stub."""
    global _LOADED_MODEL
    if _LOADED_MODEL is None:
        # _LOADED_MODEL = ort.InferenceSession(config.ARCFACE_ONNX_PATH, ...)
        pass
    return _LOADED_MODEL


# -----------------------------------------------------------------------------
# Preprocessing (TODO)
# -----------------------------------------------------------------------------
# 1) Face detection: MTCNN, RetinaFace, or provider-built-in (e.g. insightface).
# 2) Alignment: 5-point or 106-point, resize to model input (e.g. 112x112).
# 3) Normalization: mean/std or [0,1] scaling as required by ArcFace.
# -----------------------------------------------------------------------------


def _preprocess(image_bytes: bytes) -> bytes | None:
    """
    Placeholder for: decode image -> detect face -> crop & align -> normalize -> tensor.

    TODO:
    - Decode image (PIL/cv2) from image_bytes
    - Run face detector; if no face: return None (caller sets face_detected=False)
    - Align face (e.g. 5-point), resize to 112x112 (or model input size)
    - Normalize: e.g. (pix - 127.5) / 128 or model-specific
    - Return as bytes/tensor for model input; None if no face
    """
    return image_bytes  # Stub: always pass through


def _run_arcface(tensor_or_bytes) -> List[float]:
    """
    Run ArcFace forward pass.

    TODO:
    - Convert preprocessed crop to model input (numpy/tensor)
    - output = session.run(None, {input_name: model_input})[0]
    - L2-normalize and return output[0].tolist()
    """
    return []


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

    For stub: uses _stub_embed. For production: preprocess -> run ArcFace.
    """
    model = _load_model()
    if model is not None:
        # --- Preprocessing ---
        preprocessed = _preprocess(image_bytes)
        if preprocessed is None:
            return [], False
        # --- ArcFace forward ---
        emb = _run_arcface(preprocessed)
        if not emb or len(emb) != EMBEDDING_DIM:
            return [], False
        return emb, True

    return _stub_embed(image_bytes, force_face_detected)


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
