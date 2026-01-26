# Start Identity, OCR, Face, Liveness, and Decision Engine in separate windows.
# Run from project root: .\scripts\start-all.ps1

$root = Split-Path $PSScriptRoot -Parent

Write-Host "Starting services in new windows..." -ForegroundColor Cyan
Write-Host "  Identity (3001), OCR (8003), Face (8004), Liveness (8005), Decision (8000)" -ForegroundColor Gray

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend\identity-service'; npm run start:dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-services\ocr-service'; python -m uvicorn main:app --reload --port 8003"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-services\face-service'; python -m uvicorn main:app --reload --port 8004"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-services\liveness-service'; python -m uvicorn main:app --reload --port 8005"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-services\decision-engine'; python -m uvicorn main:app --reload --port 8000"

Write-Host "Done. Five windows should have opened. Close each window to stop that service." -ForegroundColor Green
