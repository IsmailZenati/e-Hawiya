"""
OCR Service - Document image extraction and validation.

Uses EasyOCR for real text extraction from images.
"""
import re
import os
import io
from typing import Optional, List
# Fix OpenMP conflict on Windows (set before importing numpy/easyocr)
os.environ.setdefault('KMP_DUPLICATE_LIB_OK', 'TRUE')
from fastapi import FastAPI, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from PIL import Image
import easyocr
import numpy as np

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
    ocr_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence that the document is readable and key fields (name, DOB, CIN) were correctly extracted; 1.0 = high confidence, 0 = no text or errors.",
    )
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

# Initialize EasyOCR reader (English and French for CIN documents)
_OCR_READER = None

def get_ocr_reader():
    """Lazy initialization of EasyOCR reader."""
    global _OCR_READER
    if _OCR_READER is None:
        # verbose=False disables progress bar (avoids Unicode encoding issues on Windows)
        # Arabic ('ar') can only be combined with English, not French
        # Using ['ar', 'en'] for Tunisian CIN documents (Arabic + English for better coverage)
        _OCR_READER = easyocr.Reader(['ar', 'en'], gpu=False, verbose=False)
    return _OCR_READER

# CIN: 8 digits
_CIN_REGEX = re.compile(r"\b(\d{8})\b")
# Date: YYYY-MM-DD or DD/MM/YYYY or similar, also Arabic dates like "29 جويلية 2002"
_DATE_REGEX = re.compile(
    r"(\d{4}-\d{2}-\d{2})|(\d{2}/\d{2}/\d{4})|(\d{2}-\d{2}-\d{4})|(\d{2}\.\d{2}\.\d{4})|"
    r"(\d{1,2})\s+(?:جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر|"
    r"يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)\s+(\d{4})",
    re.IGNORECASE
)
# Names: Arabic and Latin characters
_NAME_REGEX = re.compile(r"\b([A-Za-z\u0600-\u06FF\u00C0-\u024F\-'\s]{2,})\b")
# Arabic month names mapping
_ARABIC_MONTHS = {
    'جانفي': '01', 'يناير': '01', 'janvier': '01', 'january': '01',
    'فيفري': '02', 'فبراير': '02', 'février': '02', 'february': '02',
    'مارس': '03', 'mars': '03', 'march': '03',
    'أفريل': '04', 'أبريل': '04', 'avril': '04', 'april': '04',
    'ماي': '05', 'مايو': '05', 'mai': '05', 'may': '05',
    'جوان': '06', 'يونيو': '06', 'juin': '06', 'june': '06',
    'جويلية': '07', 'يوليو': '07', 'juillet': '07', 'july': '07',
    'أوت': '08', 'أغسطس': '08', 'août': '08', 'august': '08',
    'سبتمبر': '09', 'septembre': '09', 'september': '09',
    'أكتوبر': '10', 'octobre': '10', 'october': '10',
    'نوفمبر': '11', 'novembre': '11', 'november': '11',
    'ديسمبر': '12', 'décembre': '12', 'december': '12',
}


def _extract_from_bytes(data: bytes, filename: str) -> ExtractedFields:
    """
    Extract identity fields from image bytes using EasyOCR.
    
    Returns extracted fields with confidence scores and fraud flags.
    """
    first_name = "John"
    last_name = "Doe"
    dob = "1990-01-15"
    cin = "12345678"
    ocr_score = 0.85
    fraud_flags: List[str] = []
    all_text = ""

    try:
        # Load image from bytes
        image = Image.open(io.BytesIO(data))
        print(f"[OCR] Image loaded: {image.size}, mode: {image.mode}, format: {image.format}")
        
        # Convert to RGB if needed
        if image.mode != 'RGB':
            image = image.convert('RGB')
        
        # Convert PIL Image to numpy array for EasyOCR
        img_array = np.array(image)
        print(f"[OCR] Image array shape: {img_array.shape}")
        
        # Run OCR
        print("[OCR] Initializing EasyOCR reader...")
        reader = get_ocr_reader()
        print("[OCR] Running OCR on image...")
        results = reader.readtext(img_array)
        print(f"[OCR] Found {len(results)} text detections")
        
        # Combine all detected text, preserving line breaks for better parsing
        # Sort by vertical position (top to bottom) to maintain document structure
        sorted_results = sorted(results, key=lambda x: (x[0][0][1] + x[0][2][1]) / 2)  # Sort by average Y coordinate
        all_text = "\n".join([detection[1] for detection in sorted_results])
        print(f"[OCR] Extracted text (full):\n{all_text}")
        print(f"[OCR] Extracted text (first 500 chars):\n{all_text[:500]}")
        
        # Calculate average confidence
        if results:
            confidences = [detection[2] for detection in results]
            ocr_score = float(np.mean(confidences))
            print(f"[OCR] Average confidence: {ocr_score:.2f}")
        else:
            ocr_score = 0.0
            fraud_flags.append("NO_TEXT_DETECTED")
            print("[OCR] No text detected in image")
            
    except Exception as e:
        # If OCR fails, log the full error with traceback
        import traceback
        error_msg = str(e)
        error_trace = traceback.format_exc()
        print(f"[OCR] Extraction error: {error_msg}")
        print(f"[OCR] Traceback:\n{error_trace}")
        fraud_flags.append(f"OCR_PROCESSING_ERROR: {error_msg}")
        ocr_score = 0.0  # Changed from 0.3 to 0.0 to match the response you're seeing

    # Try to find CIN (8 digits)
    cin_match = _CIN_REGEX.search(all_text)
    if cin_match:
        cin = cin_match.group(1)
    else:
        fraud_flags.append("CIN_NOT_FOUND")

    # Try to find date
    # First, try Arabic date format: "29 جويلية 2002" or "تاريخ الولادة: 29 جويلية 2002"
    # More flexible pattern to handle OCR variations
    arabic_date_patterns = [
        r"تاريخ[^\n]*?(\d{1,2})\s+(جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر|يناير|فبراير|أبريل|مايو|يونيو|يوليو|أغسطس)\s+(\d{4})",
        r"(\d{1,2})\s+(جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر|يناير|فبراير|أبريل|مايو|يونيو|يوليو|أغسطس)\s+(\d{4})",
    ]
    
    arabic_match = None
    for pattern in arabic_date_patterns:
        arabic_match = re.search(pattern, all_text, re.IGNORECASE)
        if arabic_match:
            break
    
    if arabic_match:
        day = arabic_match.group(1)
        month_text = arabic_match.group(2).lower()
        year = arabic_match.group(3)
        month = _ARABIC_MONTHS.get(month_text, "")
        if month:
            dob = f"{year}-{month}-{day.zfill(2)}"
            print(f"[OCR] Parsed Arabic date: {day} {month_text} {year} -> {dob}")
        else:
            print(f"[OCR] Could not map Arabic month: {month_text}")
    else:
        # Try standard date formats
        date_match = _DATE_REGEX.search(all_text)
        if date_match:
            g = date_match.group(1) or date_match.group(2) or date_match.group(3) or date_match.group(4) or ""
            if "-" in g and len(g) == 10:
                dob = g
            elif "/" in g:
                parts = g.split("/")
                if len(parts) == 3:
                    dob = f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
            elif "." in g:
                parts = g.split(".")
                if len(parts) == 3:
                    dob = f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
        else:
            fraud_flags.append("DOB_NOT_FOUND")
            print(f"[OCR] Could not find date in text. Looking for patterns in:\n{all_text[:300]}")

    # Try to extract names from Arabic CIN format
    # On Tunisian CIN: اللقب (surname) is above الاسم (first name). OCR sometimes misreads header as "الاسم" or swaps values.
    
    extracted_first_name = None
    extracted_last_name = None
    
    # Header keywords that must NOT appear in a real name (reject CIN title text)
    HEADER_KEYWORDS = ('الجمهورية', 'التونسية', 'بطاقة', 'التعريف', 'الوطنية', 'بطاقه', 'الجمهوريف')
    
    def clean_name(s: str) -> str:
        # Take only first line if OCR concatenated multiple lines
        s = s.split('\n')[0].strip()
        s = re.sub(r'^(?:بن|ابن|ال|و)\s+', '', s)
        s = re.sub(r'\s+بن\s+.*$', '', s)  # stop at "بن" (father's name)
        s = re.sub(r'\s+', ' ', s).strip()
        return s
    
    def is_header_or_invalid(s: str) -> bool:
        if not s or len(s) < 2:
            return True
        if len(s) > 60:  # real names are not this long
            return True
        if any(kw in s for kw in HEADER_KEYWORDS):
            return True
        if not any('\u0600' <= c <= '\u06FF' for c in s):
            return True
        return False
    
    def is_valid_name(s: str) -> bool:
        if not s or len(s) < 3:  # Reject very short fragments like "الد"
            return False
        return bool(not is_header_or_invalid(s))
    
    # 1) Handle case where labels and values are on separate lines (common OCR issue)
    #    Look for label lines (اللقب, الاسم) and match with adjacent value lines
    lines = [line.strip() for line in all_text.split('\n') if line.strip()]
    
    # Find label positions and candidate name values
    label_positions = {}  # {line_index: 'last' or 'first'}
    candidate_names = []  # [(line_index, value, word_count)]
    
    for i, line in enumerate(lines):
        line_clean = line.strip()
        # Check for last name label
        if line_clean == 'اللقب' or line_clean == 'لقب' or re.match(r'^اللقب\s*[:]?\s*$', line_clean):
            label_positions[i] = 'last'
            print(f"[OCR] Found اللقب label at line {i}: {line_clean}")
        # Check for first name label (including misread "اراسم")
        elif line_clean == 'الاسم' or line_clean == 'اسم' or line_clean == 'اراسم' or re.match(r'^(?:ال)?اسم\s*[:]?\s*$', line_clean):
            label_positions[i] = 'first'
            print(f"[OCR] Found الاسم label at line {i}: {line_clean}")
        # Check if this line looks like a name value (not a label, not header, not CIN number)
        elif not re.match(r'^\d{8}$', line_clean) and is_valid_name(line_clean):
            word_count = len(line_clean.split())
            candidate_names.append((i, line_clean, word_count))
            print(f"[OCR] Candidate name at line {i}: '{line_clean}' ({word_count} words)")
    
    # Match labels to nearby values (check both previous and next lines, prefer best match)
    for label_idx, label_type in label_positions.items():
        candidates = []
        
        # Check previous line
        if label_idx > 0:
            prev_line = lines[label_idx - 1].strip()
            if is_valid_name(prev_line):
                word_count = len(prev_line.split())
                candidates.append(('prev', prev_line, word_count))
        
        # Check next line
        if label_idx + 1 < len(lines):
            next_line = lines[label_idx + 1].strip()
            if is_valid_name(next_line):
                word_count = len(next_line.split())
                candidates.append(('next', next_line, word_count))
        
        # Choose best candidate based on label type
        if candidates:
            if label_type == 'last':
                # For last name (اللقب), prefer single-word names
                single_word = [c for c in candidates if c[2] == 1]
                if single_word:
                    best = single_word[0]
                else:
                    best = candidates[0]  # fallback to first candidate
                if not extracted_last_name:
                    extracted_last_name = clean_name(best[1])
                    print(f"[OCR] Matched last name (اللقب) label at line {label_idx} with value '{extracted_last_name}' from {best[0]} line")
            elif label_type == 'first':
                # For first name (الاسم), prefer multi-word names
                multi_word = [c for c in candidates if c[2] >= 2]
                if multi_word:
                    best = multi_word[0]
                else:
                    best = candidates[0]  # fallback to first candidate
                if not extracted_first_name:
                    extracted_first_name = clean_name(best[1])
                    print(f"[OCR] Matched first name (الاسم) label at line {label_idx} with value '{extracted_first_name}' from {best[0]} line")
    
    # 2) Fallback: if we found candidate names but no labels matched, use word count heuristic
    #    On Tunisian CIN: first name is usually 2 words, last name is usually 1 word
    if not extracted_first_name or not extracted_last_name:
        # Sort candidates by word count (1-word names are likely last names, 2+ word names are likely first names)
        single_word_names = [c for c in candidate_names if c[2] == 1 and is_valid_name(c[1])]
        multi_word_names = [c for c in candidate_names if c[2] >= 2 and is_valid_name(c[1])]
        
        if not extracted_last_name and single_word_names:
            extracted_last_name = clean_name(single_word_names[0][1])
            print(f"[OCR] Using single-word candidate as last name: {extracted_last_name}")
        if not extracted_first_name and multi_word_names:
            extracted_first_name = clean_name(multi_word_names[0][1])
            print(f"[OCR] Using multi-word candidate as first name: {extracted_first_name}")
    
    # 2) If we got one name but not the other, try the other label for the missing one (OCR sometimes swaps).
    if extracted_first_name and not extracted_last_name:
        for line in lines:
            line = line.strip()
            if not line:
                continue
            if line.startswith('الاسم') or re.match(r'^اسم\s*[:\s]', line):
                val = re.sub(r'^(?:ال)?اسم\s*[:\s]*', '', line, flags=re.IGNORECASE).strip()
                val = clean_name(val)
                if is_valid_name(val) and val != extracted_first_name:
                    extracted_last_name = val
                    print(f"[OCR] Using الاسم line as last name (swap): {val}")
                    break
    if extracted_last_name and not extracted_first_name:
        for line in lines:
            line = line.strip()
            if not line:
                continue
            if line.startswith('اللقب') or re.match(r'^لقب\s*[:\s]', line):
                val = re.sub(r'^(?:ال)?لقب\s*[:\s]*', '', line, flags=re.IGNORECASE).strip()
                val = clean_name(val)
                if is_valid_name(val) and val != extracted_last_name:
                    extracted_first_name = val
                    print(f"[OCR] Using اللقب line as first name (swap): {val}")
                    break
    
    # 3) If we have two values but they're swapped (اللقب gave first name, الاسم gave last name), fix by word count:
    #    On Tunisian CIN, first name is often 2 words (e.g. محمد اسماعيل), last name 1 word (e.g. الزناتي).
    if extracted_first_name and extracted_last_name:
        first_words = len(extracted_first_name.split())
        last_words = len(extracted_last_name.split())
        if first_words == 1 and last_words >= 2:
            extracted_first_name, extracted_last_name = extracted_last_name, extracted_first_name
            print(f"[OCR] Swapped first/last by word count -> first: {extracted_first_name}, last: {extracted_last_name}")
    
    # 4) Fallback: regex on full text
    if not extracted_first_name:
        for pattern in [r'الاسم\s*[:\s]+\s*([^\n]+?)(?=\n|$|بن\s|اللقب|تاريخ)', r'اسم\s*[:\s]+\s*([^\n]+?)(?=\n|$|بن\s|اللقب|تاريخ)']:
            m = re.search(pattern, all_text, re.IGNORECASE)
            if m:
                val = clean_name(m.group(1))
                if is_valid_name(val) and len(val) > 3:
                    extracted_first_name = val
                    print(f"[OCR] Found first name (الاسم) from regex: {val}")
                    break
    if not extracted_last_name:
        for pattern in [r'اللقب\s*[:\s]+\s*([^\n]+?)(?=\n|$|بن\s|الاسم|تاريخ)', r'لقب\s*[:\s]+\s*([^\n]+?)(?=\n|$|بن\s|الاسم|تاريخ)']:
            m = re.search(pattern, all_text, re.IGNORECASE)
            if m:
                val = clean_name(m.group(1))
                if is_valid_name(val) and len(val) > 3:
                    extracted_last_name = val
                    print(f"[OCR] Found last name (اللقب) from regex: {val}")
                    break
    
    if extracted_first_name:
        first_name = extracted_first_name.strip()
        print(f"[OCR] Using first name: {first_name}")
    if extracted_last_name:
        last_name = extracted_last_name.strip()
        print(f"[OCR] Using last name: {last_name}")
    
    # Fallback: look for capitalized words (for Latin names)
    if not extracted_first_name or not extracted_last_name:
        words = _NAME_REGEX.findall(all_text)
        # Filter for capitalized words (likely names) or Arabic words
        capitalized_words = [w.strip() for w in words if w and (w[0].isupper() or '\u0600' <= w[0] <= '\u06FF') and len(w.strip()) > 2]
        if len(capitalized_words) >= 2:
            if not extracted_first_name:
                first_name = capitalized_words[0]
            if not extracted_last_name:
                last_name = capitalized_words[1]
        elif len(capitalized_words) == 1:
            if not extracted_first_name:
                first_name = capitalized_words[0]
                fraud_flags.append("LAST_NAME_NOT_FOUND")
    
    if not extracted_first_name and not extracted_last_name:
        fraud_flags.append("NAMES_NOT_FOUND")

    # Adjust ocr_score based on fraud flags
    if fraud_flags:
        penalty = 0.15 * len(fraud_flags)
        ocr_score = max(0.0, ocr_score - penalty)

    # When all key fields were successfully extracted and no fraud flags, treat as high-confidence CIN
    # (ocr_score is the average EasyOCR detection confidence; this boost reflects successful parsing.)
    if not fraud_flags and first_name and last_name and dob and cin and first_name != "John" and last_name != "Doe" and cin != "12345678":
        ocr_score = max(ocr_score, 0.97)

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
    # Schedule background task for logging/audit (optional)
    background_tasks.add_task(_background_ocr_placeholder, "ocr-extract", str(file.filename or ""))

    # Run OCR extraction
    result = _extract_from_bytes(contents, file.filename or "")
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
