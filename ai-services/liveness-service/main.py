"""
Liveness Detection Service (FaceTec 3D–ready).

TODO: Replace stub with actual FaceTec 3D SDK calls.
Stub: returns random liveness_score in [0, 1]; is_live = (score >= threshold).
"""

import os
import random
import uuid
from typing import Any, Dict

from fastapi import BackgroundTasks, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

# -----------------------------------------------------------------------------
# Config
# -----------------------------------------------------------------------------

LIVENESS_THRESHOLD = float(os.getenv("LIVENESS_THRESHOLD", "0.5"))

# In-memory store for async results (stub). TODO: Redis/DB for production.
_task_store: Dict[str, Dict[str, Any]] = {}


# -----------------------------------------------------------------------------
# Stub verification
# -----------------------------------------------------------------------------


def _stub_verify(_file_bytes: bytes, _filename: str) -> Dict[str, Any]:
    """
    Stub liveness check.

    TODO: Replace with FaceTec 3D SDK:
    - Pull FaceTec 3D SDK / sample code per vendor docs
    - Send image or video to FaceTec API or run SDK locally
    - Parse response into liveness_score and is_live
    """
    score = round(random.uniform(0.0, 1.0), 4)
    is_live = score >= LIVENESS_THRESHOLD
    return {
        "liveness_score": score,
        "is_live": is_live,
        "metadata": {
            "stub": True,
            "message": "FaceTec 3D SDK not integrated; using random stub.",
        },
    }


# -----------------------------------------------------------------------------
# FastAPI app
# -----------------------------------------------------------------------------

app = FastAPI(
    title="Liveness Service",
    description="Liveness detection for identity verification (FaceTec 3D–ready)",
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
    return {"status": "ok", "service": "liveness-service"}


@app.post("/liveness/verify")
async def verify(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    async_result: bool = Query(False, alias="async", description="Return task_id and run in background"),
):
    """
    Run liveness check on image or video.

    - Sync (default): returns { liveness_score, is_live, metadata? }.
    - async=1: returns { task_id }; use GET /liveness/status/{task_id} for result.
    """
    raw = await file.read()

    if async_result:
        task_id = str(uuid.uuid4())

        def _run_and_store():
            result = _stub_verify(raw, file.filename or "")
            _task_store[task_id] = {"status": "completed", **result}

        background_tasks.add_task(_run_and_store)
        return {"task_id": task_id}

    result = _stub_verify(raw, file.filename or "")
    return {
        "liveness_score": result["liveness_score"],
        "is_live": result["is_live"],
        "metadata": result.get("metadata"),
    }


@app.get("/liveness/status/{task_id}")
async def status(task_id: str):
    """
    Optional async: return liveness result for a task_id from
    POST /liveness/verify?async=1.
    """
    if task_id not in _task_store:
        raise HTTPException(status_code=404, detail="Task not found or expired.")
    rec = _task_store[task_id]
    if rec.get("status") == "completed":
        return {
            "status": "completed",
            "liveness_score": rec["liveness_score"],
            "is_live": rec["is_live"],
            "metadata": rec.get("metadata"),
        }
    return {"status": "pending"}


# -----------------------------------------------------------------------------
# Run
# -----------------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", 8005))
    uvicorn.run(app, host="0.0.0.0", port=port)
