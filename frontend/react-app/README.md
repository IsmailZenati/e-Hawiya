# e-Hawiya – Frontend

Minimal React + TypeScript (Vite) UI for the digital identity platform. Connects to Identity, OCR, Face, Liveness, and Decision Engine (stubs).

## Run

```bash
npm install
npm run dev
```

App: http://localhost:5173

## Build

```bash
npm run build
npm run preview
```

## Pages

- **Home** – intro and links
- **Identity Verification** – create identity, OCR extract/validate, face embed, liveness verify, decision evaluate; “Run full flow” runs the pipeline and navigates to Results
- **Results** – identity, OCR, face (embedding preview), liveness, decision (confidence, decision)

## Services

Ensure these are running:

| Service        | Port | Purpose                    |
|----------------|------|----------------------------|
| Identity       | 3001 | identities CRUD, status    |
| OCR            | 8003 | /ocr/extract, /ocr/validate|
| Face           | 8004 | /face/embed                |
| Liveness       | 8005 | /liveness/verify           |
| Decision Engine| 8000 | /evaluate                  |

Override bases via `.env` (see `.env.example`).

## TODOs

- JWT: replace `JWT_PLACEHOLDER` in `src/config.ts` with token from AuthContext / login
- RBAC: role-based UI (admin/operator/auditor/user)
- Rate limiting / captcha
- Replace stub responses with real AI outputs when backends are ready
