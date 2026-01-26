"""
Pydantic schemas for Face Service API.
"""
from typing import List
from pydantic import BaseModel, Field


class EmbedResponse(BaseModel):
    embedding: List[float] = Field(..., description="Face embedding vector")
    face_detected: bool = Field(..., description="Whether a face was detected")
    embedding_dim: int = Field(..., description="Dimension of the embedding")
    model: str = Field(..., description="Model identifier (e.g. arcface)")
    version: str = Field(..., description="Model/source version (e.g. stub)")


class CompareRequest(BaseModel):
    embeddingA: List[float] = Field(..., description="First embedding vector")
    embeddingB: List[float] = Field(..., description="Second embedding vector")


class CompareResponse(BaseModel):
    score: float = Field(..., ge=0.0, le=1.0, description="Cosine similarity score")
    match: bool = Field(..., description="True if score >= threshold")
    threshold: float = Field(..., description="Threshold used for match decision")
