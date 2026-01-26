"""
OCR Service - Document image extraction and validation.

TODO: Plug in real OCR model (e.g., Tesseract, EasyOCR, PaddleOCR, or cloud APIs)
for production extraction. Current implementation uses stubs/regex.
"""
import re
import os
from typing import Optional, List
from fastapi import FastAPI, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="OCR Service",
    description="Document OCR extraction and validation for identity verification",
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

# --- Request/Response Models ---


class ExtractedFields(BaseModel):
    """Fields returned from /ocr/extract."""
    firstName: str = Field(..., description="Extracted first name")
    lastName: str = Field(..., description="Extracted last name")
    dob: str = Field(..., description="Extracted date of birth (YYYY-MM-DD)")
    cinNumber: str = Field(..., description="Extracted CIN number")
    ocr_score: float = Field(..., ge=0.0, le=1.0, description="OCR confidence score")
    fraudFlags: List[str] = Field(default_factory=list, description="Detected fraud indicators")


class ValidateRequest(BaseModel):
    """Request body for /ocr/validate."""
    firstName: str = ""
    lastName: str = ""
    dob: str = ""
    cinNumber: str = ""


class ValidateResponse(BaseModel):
    """Response from /ocr/validate."""
    valid: bool = Field(..., description="Whether the extracted fields pass validation")
    qualityScore: float = Field(..., ge=0.0, le=1.0, description="Overall quality score")


# --- Stub Extraction Logic ---

# CIN: 8 digits
_CIN_REGEX = re.compile(r"\b(\d{8})\b")
# Date: YYYY-MM-DD or DD/MM/YYYY or similar
_DATE_REGEX = re.compile(r"(\d{4}-\d{2}-\d{2})|(\d{2}/\d{2}/\d{4})|(\d{2}-\d{2}-\d{4})")
# Names: simple word patterns (stub)
_NAME_REGEX = re.compile(r"\b([A-Za-z\u00C0-\u024F\-']{2,})\b")


def _stub_extract_from_bytes(data: bytes, filename: str) -> ExtractedFields:
    """
    Stub extraction from raw file bytes.

    TODO: Replace with real OCR:
    - Load image (PIL, OpenCV, etc.)
    - Run OCR model (Tesseract, EasyOCR, PaddleOCR, Google Vision, AWS Textract)
    - Parse structured fields from raw text (NLP/regex)
    - Compute ocr_score from model confidence
    - Run fraud checks (duplicate CIN, tampering, template mismatch)
    """
    text = data.decode("utf-8", errors="replace") if isinstance(data, bytes) else str(data)
    # If binary image, we cannot decode; use mock values
    if len(text) > 2000 or "\x00" in text[:100]:
        text = ""

    first_name = "John"
    last_name = "Doe"
    dob = "1990-01-15"
    cin = "12345678"
    ocr_score = 0.85
    fraud_flags: List[str] = []

    # Try to find CIN
    m = _CIN_REGEX.search(text)
    if m:
        cin = m.group(1)
    elif not text or len(text) < 10:
        fraud_flags.append("CIN_NOT_FOUND")

    # Try to find date
    m = _DATE_REGEX.search(text)
    if m:
        g = m.group(1) or m.group(2) or m.group(3) or ""
        if "-" in g and len(g) == 10:
            dob = g
        elif "/" in g:
            parts = g.split("/")
            if len(parts) == 3:
                dob = f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
    elif not text or len(text) < 10:
        fraud_flags.append("DOB_NOT_FOUND")

    # Stub: try to get two words as first/last (very naive)
    words = _NAME_REGEX.findall(text)
    if len(words) >= 2:
        first_name = words[0]
        last_name = words[1]
    elif not text or len(text) < 10:
        fraud_flags.append("NAMES_NOT_FOUND")

    # Stub ocr_score: lower if we had to use defaults
    if fraud_flags:
        ocr_score = max(0.0, ocr_score - 0.15 * len(fraud_flags))

    return ExtractedFields(
        firstName=first_name,
        lastName=last_name,
        dob=dob,
        cinNumber=cin,
        ocr_score=round(ocr_score, 2),
        fraudFlags=fraud_flags,
    )


def _validate_fields(firstName: str, lastName: str, dob: str, cinNumber: str) -> ValidateResponse:
    """
    Simple normalization and validation checks.

    TODO: Add more checks: DOB format/range, CIN checksum, name allowlist, etc.
    """
    valid = True
    score = 1.0

    # CIN: 8 digits
    cin_clean = re.sub(r"\D", "", cinNumber)
    if len(cin_clean) != 8:
        valid = False
        score -= 0.3
    else:
        cinNumber = cin_clean

    # Names not empty
    if not (firstName and firstName.strip()):
        valid = False
        score -= 0.2
    if not (lastName and lastName.strip()):
        valid = False
        score -= 0.2

    # DOB: basic format (YYYY-MM-DD or similar)
    dob_clean = dob.strip()
    if not dob_clean:
        valid = False
        score -= 0.2
    elif not re.match(r"^\d{4}-\d{2}-\d{2}$", dob_clean):
        # Accept but slightly penalize
        score -= 0.1

    qualityScore = max(0.0, min(1.0, round(score, 2)))
    return ValidateResponse(valid=valid, qualityScore=qualityScore)


async def _background_ocr_placeholder(task_id: str, _file_path: str) -> None:
    """
    Background task placeholder for async OCR processing.

    TODO: Implement async pipeline:
    - Save file to temp/storage
    - Queue job (Celery, RQ, or in-process asyncio queue)
    - Run heavy OCR in worker
    - Store result in DB/cache keyed by task_id
    - Optionally call webhook or pub/sub when done
    """
    pass


# --- Endpoints ---


@app.get("/")
async def root():
    return {"status": "ok", "service": "ocr-service"}


@app.post("/ocr/extract", response_model=ExtractedFields)
async def extract(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    """
    Extract identity fields from a document image.

    Accepts multipart/form-data with a single file.
    Returns stubbed extraction; TODO: integrate real OCR model.
    """
    contents = await file.read()
    # Placeholder: schedule a background task (no-op for now)
    # TODO: In real impl, save to temp, push to queue, return task_id or run sync
    background_tasks.add_task(_background_ocr_placeholder, "stub-id", str(file.filename or ""))

    result = _stub_extract_from_bytes(contents, file.filename or "")
    return result


@app.post("/ocr/validate", response_model=ValidateResponse)
async def validate(body: ValidateRequest):
    """
    Validate extracted fields (CIN length, non-empty names, DOB presence/format).
    """
    return _validate_fields(
        firstName=body.firstName,
        lastName=body.lastName,
        dob=body.dob,
        cinNumber=body.cinNumber,
    )


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8003))
    uvicorn.run(app, host="0.0.0.0", port=port)
