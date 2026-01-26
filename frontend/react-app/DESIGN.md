# e-Hawiya Frontend – DESIGN NOTES

High-level notes on the visual design, theme tokens, and component behaviour for the React frontend.

---

## Theme

### Colors

Defined in `tailwind.config.cjs` (under `theme.extend.colors`):

- **Primary (`brand`)**
  - `brand.DEFAULT` – `#0f3b63` (deep blue, main action color)
  - `brand.light` – `#17548a` (hover state)
  - `brand.dark` – `#0a2844` (background accents)
- **Surfaces**
  - `surface.DEFAULT` – `#0f172a` (page background)
  - `surface.alt` – `#111827` (cards, panels)
- **Status colors**
  - `success` – `#16a34a` (approval, healthy state)
  - `warning` – `#f59e0b` (manual review, caution)
  - `danger` – `#dc2626` (rejections, errors)
  - `muted` – `#6b7280` (secondary text)

Usage:

- Primary buttons, links, and key highlights use `bg-brand`, `hover:bg-brand-light`.
- Cards use `bg-surface-alt`, borders `border-slate-800`, page background `bg-surface`.
- Status badges (see `StatusBadge`) mix the status colors with translucent backgrounds.

### Typography

- Base font: system UI (`system-ui, -apple-system, Segoe UI, Roboto, sans-serif` via browser default).
- Headings:
  - Page titles: `text-xl`–`text-2xl`, `font-semibold`, tight tracking.
  - Card titles: `text-base`–`text-lg`, `font-semibold`.
- Body:
  - Default body: `text-sm` for most copy, `text-xs` for helper / meta text.
  - Monospace data: `font-mono text-[11px]` inside `pre` blocks for API responses.

---

## Layout & components

### PageLayout

File: `src/components/PageLayout.tsx`

- Wraps the whole app with:
  - **Header**: logo badge (`eH`), app name, small subtitle, and main nav (`/`, `/verify`, `/results`, `/login`).
  - **Main**: centered content (`max-w-6xl`) with responsive padding.
  - **Footer**: small disclaimer that this is a demo / sandbox only.
- Mobile-first, with nav collapsing to icons/text and layout stacking vertically.

### Buttons

File: `src/components/Buttons.tsx`

- `PrimaryButton`: deep blue filled button with soft shadow and rounded 2xl corners.
- `SecondaryButton`: outlined / subtle button on dark background.
- Both:
  - Are fully keyboard focusable.
  - Apply `disabled:opacity-50` and `cursor-not-allowed` on `disabled`.

### Stepper & StepCard

Files:
- `src/components/Stepper.tsx`
- `src/components/StepCard.tsx`

- **Stepper**
  - Shows 5 steps with numbered circles, labels, and a progress bar.
  - Current step uses `bg-brand text-white`.
  - Completed steps use `bg-emerald-500/10 text-emerald-400`.
- **StepCard**
  - Reusable shell around each step in `/verify`.
  - Rounded `2xl`, border, soft shadow, title + optional subtitle + content.

### StatusBadge

File: `src/components/StatusBadge.tsx`

- Used on the Results page for decision states (`AUTO_APPROVED`, `AUTO_REJECTED`, `MANUAL_REVIEW`) and info tags.
- Variants: `success`, `error`, `warning`, `info` with dot indicator and pill shape.

### FileUpload

File: `src/components/FileUpload.tsx`

- Wraps a file input with:
  - Label
  - Optional description
  - Tailwind-styled dashed drop area look (`border-dashed`, `bg-slate-900/40`).
- For this sprint, it only opens the file picker (no drag & drop).

### Toast / notifications

File: `src/components/Toast.tsx`

- Inline alert with:
  - Severity (`success`, `error`, `info`).
  - Strong status label and message.
  - Optional “Close” button.
- Used by `/verify` for API success/failure feedback.

### ResultCard

File: `src/components/ResultCard.tsx`

- Wrapper used on the Results page to present:
  - Identity
  - OCR
  - Face
  - Liveness
  - Decision
- Each card can show a `badge` (e.g., `StatusBadge`) in the header.

---

## Behaviour & UX

### Multi-step verification (/verify)

Steps:
1. **Identity info**
   - Form fields: `firstName`, `lastName`, `dob`, `cinNumber`.
   - Client-side validation:
     - CIN: exactly 8 digits (`/^\d{8}$/`).
     - DOB: basic `YYYY-MM-DD` regex.
   - “Save & continue” creates the identity via the Identity service and advances to step 2.

2. **Upload CIN document**
   - CIN file upload via `FileUpload`.
   - Buttons:
     - “Run OCR extract” → `/ocr/extract`
     - “Validate fields” → `/ocr/validate`
   - Shows OCR and validation JSON in compact `pre` blocks.

3. **Upload Selfie**
   - Selfie `FileUpload`, wired to `/face/embed`.
   - Optional 1:1 comparison section:
     - Face A / Face B uploads, both `face/embed`, then `face/compare`.
   - **Camera note:** a small helper text clarifies that camera capture will be added later (TODO).

4. **Liveness**
   - File upload (image or video) to `/liveness/verify`.
   - Reminder that this is a stub and that a real FaceTec 3D SDK integration is a TODO.

5. **Review & submit**
   - Summarises identity inputs and signal snapshots (OCR score, face match score, liveness score).
   - Buttons:
     - “Evaluate only” – calls the Decision Engine directly with current scores.
     - “Run full flow & open results” – runs existing `runFullFlow` logic (identity + AI services + decision) and navigates to `/results`.

All business logic and API contracts remain unchanged; only the presentation and flow are improved.

### Results page

File: `src/pages/Results.tsx`

- Reads state from `location.state` or falls back to the last successful run stored in `localStorage` under `ehawiya:lastRun`.
- Sections:
  - Identity (with ID and full JSON).
  - OCR (score + payload + validation).
  - Face (flag + embedding preview + payload).
  - Liveness (score + `is_live` + payload).
  - Decision (confidence, decision, rules version + payload).
- Decision uses `StatusBadge` to emphasise `AUTO_APPROVED`, `AUTO_REJECTED`, or `MANUAL_REVIEW`.

---

## Accessibility notes

- All form controls are paired with `<label>` elements and use `htmlFor` + `id`.
- Buttons are native `<button>` elements with visible focus via Tailwind focus ring utilities.
- Stepper uses `aria-current="step"` on the current step indicator.
- Toast and result sections use semantic markup; further ARIA enhancements (e.g. live regions for toasts) can be added in a later accessibility-focused sprint.

