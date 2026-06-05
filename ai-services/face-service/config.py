"""
Face Service configuration.

TODO: Load from .env / environment in production.
"""
import os

# --- Model ---
MODEL_NAME = "arcface"
# Version string is just a label for the backing implementation.
# With InsightFace + buffalo_l ONNX models loaded, this is a real ArcFace pipeline.
MODEL_VERSION = "insightface-buffalo_l"
EMBEDDING_DIM = 512

# --- Similarity ---
# Cosine similarity threshold for 1:1 verification (match vs no-match).
# score >= SIMILARITY_THRESHOLD → match: true
#
# Scores come from cosine_similarity in arcface_adapter: raw cosine in [-1,1] is mapped to
# score = (cos + 1) / 2  → range [0, 1]. Uncorrelated embeddings sit ~0.5; same person is usually >0.72.
# With real ArcFace, same-person scores are often >0.78; impostors usually <0.65 in (cos+1)/2 space.
# Tune with FACE_SIMILARITY_THRESHOLD; stub-spherical pairs cluster near ~0.5.
SIMILARITY_THRESHOLD = float(os.getenv("FACE_SIMILARITY_THRESHOLD", "0.78"))

# --- Paths (for future ArcFace integration) ---
# TODO: Set via env. Do NOT commit real model paths or weights.
# ARCFACE_WEIGHTS_PATH = os.getenv("ARCFACE_WEIGHTS_PATH", "")
# ARCFACE_ONNX_PATH = os.getenv("ARCFACE_ONNX_PATH", "")
