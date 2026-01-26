import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createIdentity,
  ocrExtract,
  ocrValidate,
  faceEmbed,
  faceCompare,
  livenessVerify,
  decisionEvaluate,
  getErrorMessage,
} from '../api';
import { Toast } from '../components/Toast';
import { Stepper } from '../components/Stepper';
import { StepCard } from '../components/StepCard';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { FileUpload } from '../components/FileUpload';
import { StatusBadge } from '../components/StatusBadge';

type Alert = { type: 'success' | 'error' | 'info'; msg: string };
const LAST_RUN_KEY = 'ehawiya:lastRun';

export function IdentityVerification() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<string | null>(null);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [step, setStep] = useState(0); // 0..4

  // Identity
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [cinNumber, setCinNumber] = useState('');
  const [cinFile, setCinFile] = useState<File | null>(null);
  const [identityId, setIdentityId] = useState<string | null>(null);

  // OCR
  const [ocrResult, setOcrResult] = useState<Record<string, unknown> | null>(null);
  const [ocrValid, setOcrValid] = useState<Record<string, unknown> | null>(null);

  // Face
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [faceResult, setFaceResult] = useState<Record<string, unknown> | null>(null);
  const [, setFaceEmbedding] = useState<number[] | null>(null);
  const [faceCompareA, setFaceCompareA] = useState<number[] | null>(null);
  const [faceCompareB, setFaceCompareB] = useState<number[] | null>(null);
  const [faceCompareResult, setFaceCompareResult] = useState<Record<string, unknown> | null>(null);

  // Liveness
  const [livenessFile, setLivenessFile] = useState<File | null>(null);
  const [livenessResult, setLivenessResult] = useState<Record<string, unknown> | null>(null);

  // Decision
  const [decisionResult, setDecisionResult] = useState<Record<string, unknown> | null>(null);

  const clearAlert = () => setAlert(null);
  const handle = async (key: string, fn: () => Promise<unknown>, onOk?: (d: unknown) => void) => {
    setLoading(key);
    setAlert(null);
    try {
      const d = await fn();
      onOk?.(d);
      setAlert({ type: 'success', msg: 'Done.' });
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(null);
    }
  };

  const runFullFlow = async () => {
    setLoading('full')
    setAlert(null)
    let lastOcr: Record<string, unknown> | null = null
    let lastOcrValid: Record<string, unknown> | null = null
    let lastFace: Record<string, unknown> | null = null
    let lastLiv: Record<string, unknown> | null = null
    try {
      const idRes = await createIdentity({ firstName, lastName, dob, cinNumber }) as Record<string, unknown>
      const id = (idRes._id ?? idRes.id) as string
      setIdentityId(id)

      let ocr_score = 0.85
      let face_score = 0.85
      let liveness_score = 0.85

      if (cinFile) {
        const o = await ocrExtract(cinFile) as Record<string, unknown>
        lastOcr = o
        setOcrResult(o)
        ocr_score = Number(o.ocr_score) || 0.85

        // Validate using extracted fields (fallback to form fields)
        const v = await ocrValidate({
          firstName: String((o as { firstName?: unknown }).firstName ?? firstName),
          lastName: String((o as { lastName?: unknown }).lastName ?? lastName),
          dob: String((o as { dob?: unknown }).dob ?? dob),
          cinNumber: String((o as { cinNumber?: unknown }).cinNumber ?? cinNumber),
        }) as Record<string, unknown>
        lastOcrValid = v
        setOcrValid(v)
      }
      if (faceFile) {
        const f = await faceEmbed(faceFile) as Record<string, unknown>
        lastFace = f
        setFaceResult(f)
        setFaceEmbedding((f.embedding as number[] | undefined) ?? null)
        face_score = (f.face_detected as boolean) ? 0.9 : 0.3
      }
      if (livenessFile) {
        const l = await livenessVerify(livenessFile) as Record<string, unknown>
        lastLiv = l
        setLivenessResult(l)
        liveness_score = Number(l.liveness_score) ?? 0.85
      }

      const dec = await decisionEvaluate({ ocr_score, face_score, liveness_score }) as Record<string, unknown>
      setDecisionResult(dec)
      setAlert({ type: 'success', msg: 'Full flow completed.' })
      const state = {
        identityId: id,
        identity: idRes,
        ocrResult: lastOcr,
        ocrValid: lastOcrValid,
        faceResult: lastFace,
        faceEmbedding: (lastFace?.embedding as number[] | undefined) ?? null,
        livenessResult: lastLiv,
        decisionResult: dec,
      }
      localStorage.setItem(LAST_RUN_KEY, JSON.stringify(state));
      navigate('/results', { state });
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(null);
    }
  };

  const canGoNextFromStep = (idx: number): boolean => {
    if (idx === 0) {
      const cinValid = /^\d{8}$/.test(cinNumber);
      const dobValid = /^\d{4}-\d{2}-\d{2}$/.test(dob);
      return Boolean(firstName && lastName && cinValid && dobValid);
    }
    return true;
  };

  const goNext = () => {
    if (step < 4 && canGoNextFromStep(step)) {
      setStep(step + 1);
    }
  };

  const goBack = () => {
    if (step > 0) setStep(step - 1);
  };

  return (
    <div className="space-y-4">
      {alert && (
        <Toast type={alert.type} message={alert.msg} onClose={clearAlert} />
      )}

      <Stepper
        currentIndex={step}
        steps={[
          { id: 'identity', label: 'Identity info' },
          { id: 'cin', label: 'Upload CIN document' },
          { id: 'selfie', label: 'Upload selfie' },
          { id: 'liveness', label: 'Liveness check' },
          { id: 'review', label: 'Review & submit' },
        ]}
      />

      {step === 0 && (
        <StepCard
          title="1. Identity information"
          subtitle="Enter the citizen’s basic identity details. CIN must be exactly 8 digits."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-100" htmlFor="firstName">
                First name
              </label>
              <input
                id="firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="John"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-100" htmlFor="lastName">
                Last name
              </label>
              <input
                id="lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Doe"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-100" htmlFor="dob">
                Date of birth
              </label>
              <input
                id="dob"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                placeholder="1990-01-15"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">Format: YYYY-MM-DD</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-100" htmlFor="cin">
                CIN number
              </label>
              <input
                id="cin"
                value={cinNumber}
                onChange={(e) => setCinNumber(e.target.value)}
                placeholder="12345678"
                maxLength={8}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">Exactly 8 digits.</p>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="space-y-1 text-xs text-slate-400">
              <p>This step will also create the identity record in the Identity service.</p>
              {identityId && (
                <p className="text-emerald-400">
                  Identity created: <span className="font-mono text-[11px]">{identityId}</span>
                </p>
              )}
            </div>
            <PrimaryButton
              type="button"
              disabled={loading !== null || !canGoNextFromStep(0)}
              onClick={() =>
                handle(
                  'identity',
                  () => createIdentity({ firstName, lastName, dob, cinNumber }),
                  (d: unknown) => {
                    const r = d as { _id?: string; id?: string };
                    setIdentityId(r._id ?? r.id ?? null);
                    goNext();
                  },
                )
              }
            >
              {loading === 'identity' ? 'Creating…' : 'Save & continue'}
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 1 && (
        <StepCard
          title="2. Upload CIN document"
          subtitle="Upload a scan or photo of the CIN. The OCR service will extract fields and compute an OCR score."
        >
          <FileUpload
            id="cin-upload"
            label="CIN document (front or back)"
            accept="image/*,.pdf"
            description="Use a test image only. Do not upload real IDs."
            onChange={(file) => setCinFile(file)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <SecondaryButton
              type="button"
              onClick={goBack}
            >
              Back
            </SecondaryButton>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                type="button"
                disabled={loading !== null || !cinFile}
                onClick={() =>
                  cinFile &&
                  handle('ocrExtract', () => ocrExtract(cinFile), (d) =>
                    setOcrResult(d as Record<string, unknown>),
                  )
                }
              >
                {loading === 'ocrExtract' ? 'Extracting…' : 'Run OCR extract'}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={loading !== null}
                onClick={() =>
                  handle(
                    'ocrValidate',
                    () => ocrValidate({ firstName, lastName, dob, cinNumber }),
                    (d) => setOcrValid(d as Record<string, unknown>),
                  )
                }
              >
                {loading === 'ocrValidate' ? 'Validating…' : 'Validate fields'}
              </PrimaryButton>
            </div>
          </div>
          <div className="mt-3 grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                OCR result
              </p>
              {ocrResult ? (
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-200">
                  {JSON.stringify(ocrResult, null, 2)}
                </pre>
              ) : (
                <p className="text-slate-500">No OCR extraction yet.</p>
              )}
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Validation
              </p>
              {ocrValid ? (
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-200">
                  {JSON.stringify(ocrValid, null, 2)}
                </pre>
              ) : (
                <p className="text-slate-500">Validation has not been run yet.</p>
              )}
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <PrimaryButton type="button" onClick={goNext}>
              Continue
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 2 && (
        <StepCard
          title="3. Upload selfie (face)"
          subtitle="Upload a selfie image for face embedding. Camera capture will be added later."
        >
          <FileUpload
            id="selfie-upload"
            label="Selfie image"
            accept="image/*"
            description="For now, this triggers the stub face embedding service."
            onChange={(file) => {
              setFaceFile(file);
              if (file) {
                handle('faceEmbed', () => faceEmbed(file), (d) => {
                  const r = d as { embedding?: number[] };
                  setFaceResult(d as Record<string, unknown>);
                  setFaceEmbedding(r.embedding ?? null);
                });
              }
            }}
          />
          <p className="text-xs text-slate-400">
            TODO: integrate secure camera capture in a future sprint. For now, this only opens the file picker.
          </p>

          <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-200">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Face service response
            </p>
            {faceResult ? (
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px]">
                {JSON.stringify(faceResult, null, 2)}
              </pre>
            ) : (
              <p className="text-slate-500">No selfie uploaded yet.</p>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <p className="text-sm font-medium text-slate-100">Optional: 1:1 face comparison</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FileUpload
                id="face-a"
                label="Face A"
                accept="image/*"
                onChange={(file) => {
                  if (file) {
                    handle('faceEmbedA', () => faceEmbed(file), (d) =>
                      setFaceCompareA((d as { embedding?: number[] }).embedding ?? null),
                    );
                  }
                }}
              />
              <FileUpload
                id="face-b"
                label="Face B"
                accept="image/*"
                onChange={(file) => {
                  if (file) {
                    handle('faceEmbedB', () => faceEmbed(file), (d) =>
                      setFaceCompareB((d as { embedding?: number[] }).embedding ?? null),
                    );
                  }
                }}
              />
            </div>
            <PrimaryButton
              type="button"
              disabled={loading !== null || !faceCompareA?.length || !faceCompareB?.length}
              onClick={() =>
                handle(
                  'faceCompare',
                  () => faceCompare(faceCompareA!, faceCompareB!),
                  (d) => setFaceCompareResult(d as Record<string, unknown>),
                )
              }
            >
              {loading === 'faceCompare' ? 'Comparing…' : 'Compare faces'}
            </PrimaryButton>
            {faceCompareResult && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-200">
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap font-mono text-[11px]">
                  {JSON.stringify(faceCompareResult, null, 2)}
                </pre>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-between">
            <SecondaryButton type="button" onClick={goBack}>
              Back
            </SecondaryButton>
            <PrimaryButton type="button" onClick={goNext}>
              Continue
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 3 && (
        <StepCard
          title="4. Liveness check"
          subtitle="Upload a short selfie video or image. The liveness service is a stub that returns a random score."
        >
          <FileUpload
            id="liveness-upload"
            label="Face image or video"
            accept="image/*,video/*"
            description="In production this would be captured via a guided liveness flow."
            onChange={(file) => {
              setLivenessFile(file);
              if (file) {
                handle('liveness', () => livenessVerify(file), (d) =>
                  setLivenessResult(d as Record<string, unknown>),
                );
              }
            }}
          />
          <p className="text-xs text-slate-400">
            TODO: integrate FaceTec 3D SDK / secure liveness capture with clear consent and policy text.
          </p>
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-200">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Liveness response
            </p>
            {livenessResult ? (
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px]">
                {JSON.stringify(livenessResult, null, 2)}
              </pre>
            ) : (
              <p className="text-slate-500">No liveness check performed yet.</p>
            )}
          </div>
          <div className="mt-4 flex justify-between">
            <SecondaryButton type="button" onClick={goBack}>
              Back
            </SecondaryButton>
            <PrimaryButton type="button" onClick={goNext}>
              Continue
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 4 && (
        <StepCard
          title="5. Review & submit"
          subtitle="Review the collected information and run the full evaluation through the Decision Engine."
        >
          <div className="grid gap-4 text-xs text-slate-200 md:grid-cols-2">
            <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Identity
              </p>
              <p>
                <span className="text-slate-400">Name:</span> {firstName || '—'} {lastName || ''}
              </p>
              <p>
                <span className="text-slate-400">DOB:</span> {dob || '—'}
              </p>
              <p>
                <span className="text-slate-400">CIN:</span> {cinNumber || '—'}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Signals snapshot
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                <StatusBadge
                  kind="info"
                  label={`OCR score: ${
                    (ocrResult as { ocr_score?: number })?.ocr_score?.toFixed(2) ?? '—'
                  }`}
                />
                <StatusBadge
                  kind="info"
                  label={`Face match: ${
                    (faceCompareResult as { score?: number })?.score?.toFixed(3) ?? 'n/a'
                  }`}
                />
                <StatusBadge
                  kind="info"
                  label={`Liveness: ${
                    (livenessResult as { liveness_score?: number })?.liveness_score?.toFixed(3) ??
                    '—'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-200">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Decision engine (preview)
            </p>
            <p>
              You can either run only the Decision Engine now or run the full flow (create identity + AI
              services + decision) and jump to the Results screen.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <SecondaryButton
                type="button"
                disabled={loading !== null}
                onClick={() =>
                  handle(
                    'decision',
                    () =>
                      decisionEvaluate({
                        ocr_score: (ocrResult as { ocr_score?: number })?.ocr_score ?? 0.85,
                        face_score:
                          (faceCompareResult as { score?: number })?.score ?? (faceResult ? 0.9 : 0.5),
                        liveness_score:
                          (livenessResult as { liveness_score?: number })?.liveness_score ?? 0.85,
                      }),
                    (d) => setDecisionResult(d as Record<string, unknown>),
                  )
                }
              >
                {loading === 'decision' ? 'Evaluating…' : 'Evaluate only'}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={loading !== null || !firstName || !lastName || !dob || !cinNumber}
                onClick={runFullFlow}
              >
                {loading === 'full' ? 'Running full flow…' : 'Run full flow & open results'}
              </PrimaryButton>
            </div>
            {decisionResult && (
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px]">
                {JSON.stringify(decisionResult, null, 2)}
              </pre>
            )}
          </div>

          <div className="mt-4 flex justify-between">
            <SecondaryButton type="button" onClick={goBack}>
              Back
            </SecondaryButton>
          </div>
        </StepCard>
      )}
    </div>
  );
}
