# Decision Engine Service

FastAPI microservice for AI-powered identity verification decision making.

## Overview

The Decision Engine evaluates identity verification scores (OCR, face recognition, liveness detection) and makes automated decisions:
- **AUTO_APPROVED**: High confidence, automatic approval
- **AUTO_REJECTED**: Low confidence, automatic rejection
- **MANUAL_REVIEW**: Medium confidence, requires human review

## Features

- ✅ Weighted score calculation (OCR, Face, Liveness)
- ✅ Configurable thresholds for decision making
- ✅ Rules versioning system
- ✅ RESTful API endpoints
- ✅ Integration points for Face Service (ArcFace) and Liveness Service (FaceTec 3D)

## Prerequisites

- Python 3.10+
- pip
- virtualenv (recommended)

## Installation

1. **Create virtual environment:**
   ```bash
   python -m venv venv
   ```

2. **Activate virtual environment:**
   ```bash
   # Windows
   venv\Scripts\activate
   
   # Linux/Mac
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

## Running the Service

### Development Mode
```bash
uvicorn main:app --reload --port 8000
```

### Production Mode
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

Or using Python directly:
```bash
python main.py
```

The service will start on `http://localhost:8000`

## API Endpoints

### 1. Evaluate Identity Verification

**POST** `/evaluate`

Evaluates scores and returns a decision.

**Request:**
```json
{
  "ocr_score": 0.95,
  "face_score": 0.88,
  "liveness_score": 0.92,
  "metadata": {
    "document_type": "passport",
    "country": "US"
  }
}
```

**Response:**
```json
{
  "confidence": 0.917,
  "decision": "AUTO_APPROVED",
  "rules_version": "v1.0"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:8000/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "ocr_score": 0.95,
    "face_score": 0.88,
    "liveness_score": 0.92
  }'
```

### 2. Get Current Rules

**GET** `/rules`

Returns the current rules configuration.

**Response:**
```json
{
  "rules_version": "v1.0",
  "weights": {
    "ocr": 0.3,
    "face": 0.4,
    "liveness": 0.3
  },
  "thresholds": {
    "approve": 0.85,
    "reject": 0.50
  }
}
```

**cURL Example:**
```bash
curl http://localhost:8000/rules
```

### 3. Update Rules

**POST** `/rules`

Updates rules configuration and automatically bumps the version.

**Request:**
```json
{
  "weights": {
    "ocr": 0.4,
    "face": 0.35,
    "liveness": 0.25
  },
  "thresholds": {
    "approve": 0.90,
    "reject": 0.45
  }
}
```

**Response:**
```json
{
  "rules_version": "v1.0.1",
  "weights": {
    "ocr": 0.4,
    "face": 0.35,
    "liveness": 0.25
  },
  "thresholds": {
    "approve": 0.90,
    "reject": 0.45
  }
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:8000/rules \
  -H "Content-Type: application/json" \
  -d '{
    "weights": {
      "ocr": 0.4,
      "face": 0.35,
      "liveness": 0.25
    },
    "thresholds": {
      "approve": 0.90,
      "reject": 0.45
    }
  }'
```

## Decision Logic

The decision engine uses a weighted sum approach:

1. **Calculate Confidence:**
   ```
   confidence = (ocr_score × ocr_weight) + 
                (face_score × face_weight) + 
                (liveness_score × liveness_weight)
   ```

2. **Make Decision:**
   - If `confidence >= approve_threshold` → **AUTO_APPROVED**
   - If `confidence <= reject_threshold` → **AUTO_REJECTED**
   - Otherwise → **MANUAL_REVIEW**

## Editing rules.json

The `rules.json` file contains the configuration:

```json
{
  "rules_version": "v1.0",
  "weights": {
    "ocr": 0.3,        // Weight for OCR score (must sum to 1.0)
    "face": 0.4,       // Weight for face recognition score
    "liveness": 0.3    // Weight for liveness detection score
  },
  "thresholds": {
    "approve": 0.85,   // Minimum confidence for auto-approval
    "reject": 0.50     // Maximum confidence for auto-rejection
  }
}
```

**Important Notes:**
- Weights must sum to 1.0
- `approve` threshold must be greater than `reject` threshold
- Changes via API automatically bump `rules_version`
- Manual edits to `rules.json` don't bump version (use API for versioning)

## Integration Points

### Face Service (ArcFace)

**TODO:** Integrate with Face Service to get `face_score` when not provided.

**Placeholder Implementation:**
- Currently uses a placeholder value (0.5) if `face_score` is not provided
- Integration should call Face Service API endpoint
- Expected response: `{"face_score": 0.0-1.0}`

**Integration Steps:**
1. Add Face Service URL to `.env`
2. Implement HTTP client to call Face Service
3. Replace placeholder in `calculate_confidence()` function
4. Handle errors gracefully (fallback to placeholder)

### Liveness Service (FaceTec 3D)

**TODO:** Integrate with Liveness Service to get `liveness_score` when not provided.

**Placeholder Implementation:**
- Currently uses a placeholder value (0.5) if `liveness_score` is not provided
- Integration should call Liveness Service API endpoint
- Expected response: `{"liveness_score": 0.0-1.0}`

**Integration Steps:**
1. Add Liveness Service URL to `.env`
2. Implement HTTP client to call Liveness Service
3. Replace placeholder in `calculate_confidence()` function
4. Handle errors gracefully (fallback to placeholder)

## Project Structure

```
decision-engine/
├── main.py              # FastAPI application
├── rules.json           # Rules configuration
├── requirements.txt     # Python dependencies
├── .env.example         # Environment variables template
├── README.md            # This file
└── venv/                # Virtual environment (created locally)
```

## Development Notes

⚠️ **This is skeleton code with TODOs**. The following need implementation:

- [ ] Face Service (ArcFace) integration
- [ ] Liveness Service (FaceTec 3D) integration
- [ ] Error handling for external service calls
- [ ] Retry logic for service calls
- [ ] Caching for rules (optional optimization)
- [ ] Logging and monitoring
- [ ] Unit tests
- [ ] Integration tests

## Testing

### Test Evaluate Endpoint

```bash
# Auto-approved case
curl -X POST http://localhost:8000/evaluate \
  -H "Content-Type: application/json" \
  -d '{"ocr_score": 0.95, "face_score": 0.90, "liveness_score": 0.88}'

# Auto-rejected case
curl -X POST http://localhost:8000/evaluate \
  -H "Content-Type: application/json" \
  -d '{"ocr_score": 0.40, "face_score": 0.35, "liveness_score": 0.30}'

# Manual review case
curl -X POST http://localhost:8000/evaluate \
  -H "Content-Type: application/json" \
  -d '{"ocr_score": 0.70, "face_score": 0.65, "liveness_score": 0.60}'
```

### Test Rules Endpoints

```bash
# Get current rules
curl http://localhost:8000/rules

# Update rules
curl -X POST http://localhost:8000/rules \
  -H "Content-Type: application/json" \
  -d '{"weights": {"ocr": 0.4, "face": 0.35, "liveness": 0.25}}'
```

## API Documentation

FastAPI automatically generates interactive API documentation:

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## Environment Variables

Create a `.env` file from `.env.example`:

```bash
cp .env.example .env
```

Edit `.env` to configure:
- `PORT`: Server port (default: 8000)
- `FACE_SERVICE_URL`: Face Service endpoint (when integrated)
- `LIVENESS_SERVICE_URL`: Liveness Service endpoint (when integrated)

## Next Steps

1. Implement Face Service (ArcFace) integration
2. Implement Liveness Service (FaceTec 3D) integration
3. Add error handling and retry logic
4. Add logging and monitoring
5. Write unit and integration tests
6. Add authentication/authorization if needed
7. Deploy to production environment
