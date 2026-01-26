#!/usr/bin/env bash
# Start Identity, OCR, Face, Liveness, and Decision Engine in parallel.
# Run from project root: ./scripts/start-all.sh
# Press Ctrl+C to stop all.

set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

trap 'echo "Stopping..."; kill 0 2>/dev/null; exit' INT TERM

echo "Starting: Identity (3001), OCR (8003), Face (8004), Liveness (8005), Decision (8000)"
echo "Press Ctrl+C to stop all."
echo ""

(cd backend/identity-service && npm run start:dev) &
(cd ai-services/ocr-service && python -m uvicorn main:app --reload --port 8003) &
(cd ai-services/face-service && python -m uvicorn main:app --reload --port 8004) &
(cd ai-services/liveness-service && python -m uvicorn main:app --reload --port 8005) &
(cd ai-services/decision-engine && python -m uvicorn main:app --reload --port 8000) &

wait
