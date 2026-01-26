# Running All Services

## Prerequisites

- **Node.js** (for Identity Service)
- **Python 3.8+** with `uvicorn` (for OCR, Face, Liveness, Decision Engine)
- **MongoDB** running (required for Identity)

Install Python deps once per AI service:

```bash
pip install -r ai-services/decision-engine/requirements.txt
pip install -r ai-services/ocr-service/requirements.txt
pip install -r ai-services/face-service/requirements.txt
pip install -r ai-services/liveness-service/requirements.txt
```

---

## Separate Commands (one terminal per service)

### 1. Identity (port 3001)

```bash
cd backend/identity-service
npm run start:dev
```

### 2. OCR (port 8003)

```bash
cd ai-services/ocr-service
uvicorn main:app --reload --port 8003
```

### 3. Face (port 8004)

```bash
cd ai-services/face-service
uvicorn main:app --reload --port 8004
```

### 4. Liveness (port 8005)

```bash
cd ai-services/liveness-service
uvicorn main:app --reload --port 8005
```

### 5. Decision Engine (port 8000)

```bash
cd ai-services/decision-engine
uvicorn main:app --reload --port 8000
```

---

## One Command: Run All at Once

From the **project root**:

```bash
npm run dev:services
```

This starts Identity, OCR, Face, Liveness, and Decision Engine in parallel using `concurrently`. Each service logs with a prefix (`identity`, `ocr`, `face`, `liveness`, `decision`).

**First time:** run `npm install` in the project root to install `concurrently`.

---

## Alternative: Scripts

- **Windows (PowerShell):** from project root run `.\scripts\start-all.ps1` — opens 5 new terminal windows (close each to stop that service).
- **Git Bash / WSL / Mac / Linux:** `chmod +x scripts/start-all.sh` once, then `./scripts/start-all.sh` — all in one terminal; `Ctrl+C` stops all.

These do not require `concurrently` or a root `npm install`.
