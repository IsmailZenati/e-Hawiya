# e-Hawiya – Frontend

React + TypeScript (Vite) UI for the digital identity platform. Connects to Identity, OCR, Face, Liveness, and Decision Engine (stubs).

---

## Run

```bash
cd frontend/react-app
npm install        # installs React, Vite, Tailwind, etc.
npm run dev
```

App: `http://localhost:5173`

Backends should be running in another terminal (for example from the repo root):

```bash
npm run dev:services
```

---

## Build

```bash
npm run build
npm run preview
```

---

## Pages & routes

- `/` – **Home / dashboard** (overview, quick start, connected services)
- `/verify` – **Multi-step identity verification** (5-step stepper)
- `/results` – **Results** (identity, OCR, face, liveness, decision; restored from last run)
- `/login` – **Placeholder login** screen (JWT stub, UI only)

The `/verify` page orchestrates the full flow using the existing REST APIs without changing their contracts.

---

## Theme & components

This frontend uses **Tailwind CSS** with a neutral e‑government style theme:

- **Primary color**: deep blue (`brand`) for primary buttons and highlights.
- **Surfaces**: dark slate (`surface`, `surface-alt`) cards with soft shadows and rounded `2xl` corners.
- **Status colors**: green (`success`), amber (`warning`), red (`danger`), sky/blue (`info`).

Core reusable components (in `src/components`):

- `PageLayout` – global header/footer and container, used by `App.tsx`
- `Buttons` – `PrimaryButton`, `SecondaryButton`
- `Stepper` – 5-step progress indicator for the /verify flow
- `StepCard` – card shell for each step
- `StatusBadge` – small lozenge badges for statuses / decisions
- `FileUpload` – reusable file input with label and helper text
- `Toast` – inline notification for success/error/info
- `ResultCard` – card wrapper for structured results on the Results page

See `DESIGN.md` for more details on colors, typography, and component behavior.

---

## API configuration (.env)

API base URLs are centralised in `src/config.ts` and can be overridden with Vite env vars:

- `VITE_IDENTITY_URL` (default: `http://localhost:3001`)
- `VITE_OCR_URL` (default: `http://localhost:8003`)
- `VITE_FACE_URL` (default: `http://localhost:8004`)
- `VITE_LIVENESS_URL` (default: `http://localhost:8005`)
- `VITE_DECISION_URL` (default: `http://localhost:8000`)

Create a `.env.local` (not committed) in `frontend/react-app` to override endpoints:

```bash
# frontend/react-app/.env.local (example)
VITE_IDENTITY_URL=http://localhost:3001
VITE_OCR_URL=http://localhost:8003
VITE_FACE_URL=http://localhost:8004
VITE_LIVENESS_URL=http://localhost:8005
VITE_DECISION_URL=http://localhost:8000
```

---

## Connected services

Ensure these services are running:

| Service         | Port | Purpose                         |
|-----------------|------|---------------------------------|
| Identity        | 3001 | `/identities` CRUD & status     |
| OCR             | 8003 | `/ocr/extract`, `/ocr/validate` |
| Face            | 8004 | `/face/embed`, `/face/compare`  |
| Liveness        | 8005 | `/liveness/verify`              |
| Decision Engine | 8000 | `/evaluate`, `/rules`           |

For convenience, the Home page shows these URLs and reminds you to start them.

---

## Notes & TODOs

- JWT: replace `JWT_PLACEHOLDER` in `src/config.ts` with a real token from the future Auth service / login.
- RBAC: role-based UI for admin/operator/auditor/user.
- Security: add captcha and stronger rate limiting on sensitive flows.
- Camera & liveness: integrate FaceTec 3D or similar SDK for guided liveness capture (currently stubbed).
- Replace stub responses with real AI outputs once backends are wired to models.

