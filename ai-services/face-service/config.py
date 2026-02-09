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
SIMILARITY_THRESHOLD = float(os.getenv("FACE_SIMILARITY_THRESHOLD", "0.5"))

# --- Paths (for future ArcFace integration) ---
# TODO: Set via env. Do NOT commit real model paths or weights.
# ARCFACE_WEIGHTS_PATH = os.getenv("ARCFACE_WEIGHTS_PATH", "")
# ARCFACE_ONNX_PATH = os.getenv("ARCFACE_ONNX_PATH", "")
