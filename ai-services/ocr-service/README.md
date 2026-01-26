# OCR Service

FastAPI microservice for document image OCR: extract identity fields and validate them.  
**Current implementation uses stubbed extraction (regex/mock values).**  
TODO: Plug in a real OCR model for production.

## Features

- **POST /ocr/extract** – multipart form-data file → `{ firstName, lastName, dob, cinNumber, ocr_score, fraudFlags[] }`
- **POST /ocr/validate** – JSON of extracted fields → `{ valid, qualityScore }`
- Async processing pattern: background task placeholder for heavy OCR
- Stub extraction with regex and fallbacks; ready to swap for real OCR

## Prerequisites

- Python 3.10+
- pip, virtualenv (recommended)

## Setup

```bash
python -m venv venv
# Windows
venv\Scripts\activate
# Linux/macOS
# source venv/bin/activate

pip install -r requirements.txt
```

## Environment

```bash
cp .env.example .env
```

Edit `.env`:

- `MONGO_URI` – MongoDB connection (optional, for future storage/audit)
- `PORT` – server port (default `8003`)

## Run

```bash
# Development
uvicorn main:app --reload --port 8003

# Or
PORT=8003 uvicorn main:app --reload
```

Or: `python main.py` (uses `PORT` from env, default 8003).

## API

### POST /ocr/extract

- **Content-Type:** `multipart/form-data`
- **Body:** `file` – document image (e.g. PNG, JPG, PDF – PDF handling is TODO)

**Response:**

```json
{
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-01-15",
  "cinNumber": "12345678",
  "ocr_score": 0.85,
  "fraudFlags": []
}
```

**cURL:**

```bash
curl -X POST http://localhost:8003/ocr/extract -F "file=@/path/to/document.png"
```

### POST /ocr/validate

- **Content-Type:** `application/json`
- **Body:**

```json
{
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-01-15",
  "cinNumber": "12345678"
}
```

**Response:**

```json
{
  "valid": true,
  "qualityScore": 1.0
}
```

**cURL:**

```bash
curl -X POST http://localhost:8003/ocr/validate \
  -H "Content-Type: application/json" \
  -d '{"firstName":"John","lastName":"Doe","dob":"1990-01-15","cinNumber":"12345678"}'
```

## Where to Integrate Real OCR

All stubbed logic is in `main.py` with `TODO` comments.

### 1. Extraction (`_stub_extract_from_bytes`)

Replace the stub with:

- **Image loading:** `PIL`, `opencv-python`, or `pdf2image` (for PDFs).
- **OCR engine (choose one or combine):**
  - **Tesseract** – `pytesseract`
  - **EasyOCR** – `easyocr`
  - **PaddleOCR** – `paddleocr` / `paddlepaddle`
  - **Cloud:** Google Vision, AWS Textract, Azure Document Intelligence
- **Structured parsing:** regex, or a small NER/model on top of raw text, to fill `firstName`, `lastName`, `dob`, `cinNumber`.
- **`ocr_score`:** from engine confidence or your own heuristic.
- **`fraudFlags`:** your rules (e.g. CIN duplicates, tampering, template mismatch).

### 2. Async / Background Processing

The `BackgroundTasks` call in `/ocr/extract` is a placeholder.

To make OCR async:

- **Option A – In-process:** Run CPU-bound OCR in a thread/process pool and store results in a cache (e.g. Redis) keyed by `task_id`; add `GET /ocr/result/{task_id}`.
- **Option B – Queue:** Send jobs to Celery, RQ, or SQS; worker runs OCR and writes to DB/cache; same `GET /ocr/result/{task_id}` (or webhook).

Implement in `_background_ocr_placeholder` and, if needed, change `/ocr/extract` to return `{ task_id }` instead of the full extraction when `?async=1`.

### 3. Validation (`_validate_fields`)

Extend with:

- Stricter DOB format/range.
- CIN checksum or authority rules.
- Name/character set rules.
- Cross-checks between fields.

### 4. MongoDB (Optional)

Use `MONGO_URI` to:

- Store extraction results and `ocr_score` for audit.
- Store validation results.
- Link to identity/verification flow.

## Project Layout

```
ai-services/ocr-service/
├── main.py           # FastAPI app, /ocr/extract, /ocr/validate, stubs
├── requirements.txt  # fastapi, uvicorn, python-multipart
├── .env.example      # MONGO_URI, PORT
├── README.md
└── .gitignore
```

## Docs

- Swagger: `http://localhost:8003/docs`
- ReDoc: `http://localhost:8003/redoc`
