# Frontend testing guide (http://localhost:5173)

Use this to test the full identity verification flow. Ensure **MongoDB** and all services are running (`npm run dev:services`).

---

## 1. Fastest test: Run full flow (minimal input)

**Goal:** Trigger the whole pipeline with the least effort.

1. Open **http://localhost:5173** → go to **Identity Verification**.
2. Fill only the **required** fields:
   - **First name:** e.g. `John`
   - **Last name:** e.g. `Doe`
   - **DOB:** `1990-01-15` (YYYY-MM-DD)
   - **CIN:** `12345678` (exactly **8 digits**)
3. *(Optional)* Add a **CIN document** image, **face** image, and **liveness** image/video. If you skip them, the app uses default scores.
4. Click **Run full flow**.

**Expected:**  
- Green “Full flow completed.”  
- Redirect to **Results** with Identity, OCR (if you uploaded CIN doc), Face (if you uploaded), Liveness (if you uploaded), and **Decision** (confidence, decision: `AUTO_APPROVED`, `AUTO_REJECTED`, or `MANUAL_REVIEW`).

---

## 2. Step‑by‑step tests (each service)

### 1) Create identity (Identity – 3001)

- **First name, Last name, DOB, CIN** (8 digits).  
- Click **Create identity**.
- **Expected:** “Created: &lt;MongoDB _id&gt;” under the button.  
- **If it fails:** Check MongoDB is running and `MONGO_URI` in `backend/identity-service/.env`. CIN must be exactly 8 digits; DOB must be YYYY‑MM‑DD.

---

### 2) OCR (OCR – 8003)

**Extract**

- In **“2. OCR”**, use **“Document image”** and choose any image (e.g. photo of a document, or any `image/*`).  
- **Expected:** On file select, the app calls `ocr/extract` and shows a JSON block with `firstName`, `lastName`, `dob`, `cinNumber`, `ocr_score`, `fraudFlags`.

**Validate**

- Fill **First name, Last name, DOB, CIN** in section 1 (they’re used here).  
- Click **Validate fields**.  
- **Expected:** A second JSON block with `valid` and `qualityScore`.

---

### 3) Face (Face – 8004)

**Embed**

- In **“3. Face”**, under **“Face image”**, choose any image with a face (or any image; stub still responds).  
- **Expected:** JSON with `embedding` (512 numbers), `face_detected`, `embedding_dim`, `model`, `version`.

**Compare (1:1)**

- **Face A:** upload an image → embedding A is stored.  
- **Face B:** upload another image → embedding B is stored.  
- Click **Compare**.  
- **Expected:** JSON with `score` (0–1), `match` (boolean), `threshold`.

---

### 4) Liveness (Liveness – 8005)

- In **“4. Liveness”**, choose a **face image or video** (`image/*` or `video/*`).  
- **Expected:** JSON with `liveness_score`, `is_live`, and optional `metadata`.  
- Stub uses random-ish scores; `is_live` is `true` when `liveness_score >=` threshold.

---

### 5) Decision Engine (Decision – 8000)

- Click **Evaluate** in **“5. Decision Engine”**.  
- The app sends `ocr_score`, `face_score`, `liveness_score` from prior steps (or defaults: 0.85, 0.5/0.9, 0.85 if no face/OCR/liveness).  
- **Expected:** JSON with `confidence`, `decision` (`AUTO_APPROVED` / `AUTO_REJECTED` / `MANUAL_REVIEW`), `rules_version`.

---

## 3. Results page

- **Reachable via:** **Run full flow** (redirect) or by going to **Results** after a full flow (state is passed via `location.state`).  
- **If you open `/results` directly** (e.g. new tab, refresh): you’ll see “Complete the flow on Identity Verification to see results here.” (no state).  

**Sections:**

- **Identity:** ID and full identity JSON.  
- **OCR:** `ocr_score` and full OCR result (or “No OCR result” if you didn’t upload a CIN doc in the flow).  
- **Face:** `face_detected`, embedding preview, full face result (or “No face result”).  
- **Liveness:** `liveness_score`, `is_live`, full liveness result (or “No liveness result”).  
- **Decision:** `confidence`, `decision`, `rules_version`, and full decision JSON.

---

## 4. Quick checklist

| What to test                  | Where                         | How                                                                 |
|------------------------------|-------------------------------|---------------------------------------------------------------------|
| Identity creation            | 1. Create identity            | Fill 4 fields, 8‑digit CIN, YYYY‑MM‑DD DOB → Create identity        |
| OCR extract                  | 2. OCR                        | Upload image → JSON with ocr_score, extracted fields                |
| OCR validate                 | 2. OCR                        | Fill fields in 1, then Validate fields                           |
| Face embed                   | 3. Face                       | Upload face image → JSON with embedding, face_detected              |
| Face compare                 | 3. Face                       | Upload Face A and Face B → Compare → score, match                   |
| Liveness                     | 4. Liveness                   | Upload image or video → liveness_score, is_live                     |
| Decision                     | 5. Decision Engine            | Evaluate → confidence, decision, rules_version                      |
| Full flow → Results          | Run full flow                 | Identity + (optional files) → auto redirect to Results with all     |

---

## 5. Common issues

- **“Request failed” / CORS / ECONNREFUSED**  
  - Confirm all 5 services are up (`npm run dev:services`) and frontend `config` points to `localhost:3001`, `8003`, `8004`, `8005`, `8000` (or your `VITE_*` overrides).  

- **Identity “Create” fails (400 / 500)**  
  - CIN: exactly **8 digits**.  
  - DOB: **YYYY-MM-DD**.  
  - MongoDB running and `backend/identity-service/.env` has `MONGO_URI`.  

- **Results empty after “Run full flow”**  
  - Don’t refresh `/results` or open it in a new tab; state is only passed when navigating from the Verify page after a successful full flow.
