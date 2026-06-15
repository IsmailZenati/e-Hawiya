import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  createIdentity,
  cinRegistryCheck,
  ocrExtract,
  ocrValidate,
  faceEmbed,
  faceMatch,
  livenessVerify,
  decisionEvaluate,
  getErrorMessage,
  sendOtp,
  verifyOtp,
  findIdentityByCin,
  updateIdentityContact,
  followUpRegister,
  deleteIdentity,
  updateIdentityProgress,
  updateIdentityOcr,
  uploadIdentityArtifact,
  updateIdentityEvaluation,
} from '../api';
import { Toast } from '../components/Toast';
import { Stepper } from '../components/Stepper';
import { StepCard } from '../components/StepCard';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { FileUpload } from '../components/FileUpload';
import { CameraCapture } from '../components/CameraCapture';
import { CameraVideoCapture } from '../components/CameraVideoCapture';
import { useAuth } from '../contexts/AuthContext';

// Google OAuth types (for email prefill only)
interface GoogleCredentialResponse {
  credential: string;
  select_by: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id?: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;
          renderButton: (element: HTMLElement, config: any) => void;
        };
      };
    };
    __googleToken?: string;
  }
}

type Alert = { type: 'success' | 'error' | 'info'; msg: string };
const LAST_RUN_KEY = 'ehawiya:lastRun';
const DIGITAL_ID_KEY = 'ehawiya:digitalIdentifier';
const VERIFICATION_STATE_KEY = 'ehawiya:verificationState';

function normalizeCin(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 8);
}

function normalizeDob(value: unknown): string {
  const s = String(value ?? '').trim();
  // Accept already-ISO; otherwise return best-effort (don't over-parse ambiguous formats)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return s;
}

function getDobCinMismatches(
  extracted: Record<string, unknown> | null,
  input: { cinNumber: string; dob: string },
): string[] {
  if (!extracted) return [];
  const extractedCin = normalizeCin((extracted as { cinNumber?: unknown }).cinNumber);
  const extractedDob = normalizeDob((extracted as { dob?: unknown }).dob);
  const inputCin = normalizeCin(input.cinNumber);
  const inputDob = normalizeDob(input.dob);
  const mismatches: string[] = [];
  if (extractedCin && inputCin && extractedCin !== inputCin) mismatches.push('national ID');
  if (extractedDob && inputDob && extractedDob !== inputDob) mismatches.push('date of birth');
  return mismatches;
}

function isPlaceholderOcr(ocr: Record<string, unknown> | null): boolean {
  if (!ocr) return true;
  const first = String((ocr as { firstName?: unknown }).firstName ?? '').trim().toLowerCase();
  const last = String((ocr as { lastName?: unknown }).lastName ?? '').trim().toLowerCase();
  const cin = normalizeCin((ocr as { cinNumber?: unknown }).cinNumber);
  // Defaults currently returned by OCR service when it fails to extract
  return (first === 'john' && last === 'doe') || cin === '12345678';
}

type VerificationState = {
  step: number;
  cinNumber: string;
  email: string;
  mobileOperator: string;
  phoneLocal: string;
  identityId: string | null;
  mobileIdStartDate: string | null;
  /* Do NOT persist ocrResult: step 3 (CIN/OCR) must be done in this session; full name comes only from actual OCR. */
};

function normalizeApplicantEmail(value: string): string {
  return value.trim().toLowerCase();
}

function isValidApplicantEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeApplicantEmail(value));
}

export function IdentityVerification() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login: setAuthToken, logout } = useAuth();
  const [loading, setLoading] = useState<string | null>(null);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [step, setStep] = useState(0); // 0..4

  // Identity + contact (names are extracted later via OCR; not collected in step 1)
  const [firstName] = useState('');
  const [lastName] = useState('');
  const [dob, setDob] = useState('');
  const [cinNumber, setCinNumber] = useState('');
  const [email, setEmail] = useState('');
  const [mobileOperator, setMobileOperator] = useState<'Telecom' | 'Ooredoo' | 'Orange' | ''>('');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneConfirmed, setPhoneConfirmed] = useState(false);
  const [digitalIdentifier, setDigitalIdentifierState] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(DIGITAL_ID_KEY) : null;
    } catch {
      return null;
    }
  });
  const setDigitalIdentifier = useCallback((value: string | null) => {
    setDigitalIdentifierState(value);
    try {
      if (typeof window !== 'undefined') {
        if (value) window.localStorage.setItem(DIGITAL_ID_KEY, value);
        else window.localStorage.removeItem(DIGITAL_ID_KEY);
      }
    } catch {
      // ignore
    }
  }, []);
  const [documentKind, setDocumentKind] = useState<'cin' | 'passport'>('cin');
  const [cinFileFront, setCinFileFront] = useState<File | null>(null);
  const [cinFileBack, setCinFileBack] = useState<File | null>(null);
  const [passportFile, setPassportFile] = useState<File | null>(null);
  const [identityId, setIdentityId] = useState<string | null>(null);
  const [identity, setIdentity] = useState<Record<string, unknown> | null>(null);
  const [mobileIdStartDate, setMobileIdStartDate] = useState<string | null>(null);

  // OTP (stubbed)
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpExpiresIn, setOtpExpiresIn] = useState<number | null>(null);
  const [otpExpired, setOtpExpired] = useState(false);

  // Registry pre-check (auto after step 1; always passes for now)
  const [, setRegistryStatus] = useState<'idle' | 'success' | 'failed'>('idle');

  // OCR
  const [ocrResult, setOcrResult] = useState<Record<string, unknown> | null>(null);
  const [ocrValid, setOcrValid] = useState<Record<string, unknown> | null>(null);
  const [ocrMismatchWarningShown, setOcrMismatchWarningShown] = useState(false);
  const [ocrValidationMismatches, setOcrValidationMismatches] = useState<string[]>([]);

  // Face
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [faceResult, setFaceResult] = useState<Record<string, unknown> | null>(null);
  const [, setFaceEmbedding] = useState<number[] | null>(null);
  const [faceLastAction, setFaceLastAction] = useState<string>('');
  const [faceMatchResult, setFaceMatchResult] = useState<{ matchPercent: number; passed: boolean; message?: string } | null>(null);
  // Liveness
  const [livenessFile, setLivenessFile] = useState<File | null>(null);
  const [livenessResult, setLivenessResult] = useState<Record<string, unknown> | null>(null);

  // Decision
  const [, setDecisionResult] = useState<Record<string, unknown> | null>(null);

  // No password / PIN at this stage (per Mobile ID flow)

  const clearAlert = () => setAlert(null);

  // Run face embed when user confirms selfie (called directly from CameraCapture onCapture)
  const runFaceEmbed = useCallback((file: File) => {
    const actionTime = new Date().toLocaleTimeString();
    setFaceLastAction(`Sent at ${actionTime}`);
    setFaceFile(file);
    setFaceResult({ pending: true });
    setFaceMatchResult(null);
    setLoading('faceEmbed');
    setAlert(null);
    faceEmbed(file)
      .then((d) => {
        const detected = (d as { face_detected?: boolean })?.face_detected === true;
        const data = d as Record<string, unknown>;
        const r = data as { embedding?: number[] };
        if (!detected) {
          setFaceResult({ ...data, error: true, message: 'No face detected' });
          setFaceEmbedding(null);
          setAlert({
            type: 'error',
            msg: 'No face detected. Please make sure your face is clearly visible and retake the photo.',
          });
          return;
        }
        setFaceResult({ ...data, error: false });
        setFaceEmbedding(r.embedding ?? null);
        setAlert({ type: 'success', msg: 'Selfie captured successfully.' });
        if (identityId) {
          uploadIdentityArtifact(identityId, 'selfie', file)
            .catch(() => {})
            .finally(() => {
              // Run face match in background for operator review; do not surface compare results to the user.
              faceMatch(identityId)
                .then((m) => {
                  if (!m?.ok || typeof m.matchPercent !== 'number') return;
                  setFaceMatchResult({
                    matchPercent: m.matchPercent,
                    passed: Boolean(m.passed),
                    message: m.message,
                  });
                })
                .catch(() => {});
            });
        }
      })
      .catch((e) => {
        console.error('[Face] runFaceEmbed: request failed', e);
        getErrorMessage(e);
        setFaceResult({
          face_detected: false,
          embedding_dim: 0,
          error: true,
          message: 'Selfie processing failed',
        });
        setAlert({
          type: 'error',
          msg: 'We couldn’t process your selfie. Please ensure your face is clearly visible and try again.',
        });
      })
      .finally(() => setLoading(null));
  }, [identityId, documentKind]);

  // Persist verification progress (step + identity/contact + step 3 OCR) so follow-up login can resume
  useEffect(() => {
    if (step < 2) return;
    const di = digitalIdentifier;
    const id = identityId;
    if (!di && !id) return;
    try {
      const state: VerificationState = {
        step,
        cinNumber,
        email: normalizeApplicantEmail(email),
        mobileOperator,
        phoneLocal,
        identityId: id,
        mobileIdStartDate,
      };
      window.localStorage.setItem(VERIFICATION_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [step, digitalIdentifier, identityId, cinNumber, email, mobileOperator, phoneLocal, mobileIdStartDate]);

  // Restore verification state when user is logged in: first try localStorage (same browser), then backend (e.g. another browser via follow-up login with CIN+phone).
  const [restoredOnce, setRestoredOnce] = useState(false);
  const restoredFromBackendRef = useRef(false);

  useEffect(() => {
    if (restoredOnce) return;
    if (!isAuthenticated) return;

    const fromFollowUp = (location.state as { fromFollowUp?: boolean; cinNumber?: string; phone?: string })?.fromFollowUp;
    const stateCin = (location.state as { cinNumber?: string })?.cinNumber;
    const statePhone = (location.state as { phone?: string })?.phone;

    // Another browser / device: restore from backend using CIN from login
    if (fromFollowUp && stateCin && !restoredFromBackendRef.current) {
      restoredFromBackendRef.current = true;
      setRestoredOnce(true);
      findIdentityByCin(stateCin)
        .then((res: { exists?: boolean; identity?: Record<string, unknown> }) => {
          if (!res.exists || !res.identity) return;
          const identityObj = res.identity as {
            id?: string;
            _id?: string;
            createdAt?: string;
            digitalIdentifier?: string;
            phone?: string;
            lastStep?: number;
          };
          const id = identityObj.id ?? identityObj._id;
          if (id) {
            setIdentityId(String(id));
            setIdentity(res.identity as Record<string, unknown>);
            if (identityObj.createdAt) setMobileIdStartDate(new Date(identityObj.createdAt).toISOString());
            if (identityObj.digitalIdentifier) setDigitalIdentifier(identityObj.digitalIdentifier);
            // IMPORTANT: never restore directly to step 4 (selfie/liveness).
            // Step 3 (document capture & OCR) must be completed in the current session to avoid "skipping OCR" bugs.
            const stepToRestore = Math.min(3, Math.max(2, identityObj.lastStep ?? 2));
            setStep(stepToRestore);
            setCinNumber(stateCin);
            setPhoneConfirmed(true);
            setOtpVerified(true);
            if (statePhone) {
              const p = String(statePhone);
              if (p.startsWith('9') && p.length >= 8) {
                setMobileOperator('Telecom');
                setPhoneLocal(p.slice(-8));
              } else if (p.length >= 8) {
                setPhoneLocal(p.slice(-8));
              }
            }
            const identityEmail = String(res.identity.email ?? '');
            if (isValidApplicantEmail(identityEmail)) {
              setEmail(normalizeApplicantEmail(identityEmail));
            }
          }
        })
        .catch(() => {});
      return;
    }

    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(VERIFICATION_STATE_KEY) : null;
    if (!raw) return;
    let state: VerificationState;
    try {
      state = JSON.parse(raw) as VerificationState;
    } catch {
      return;
    }
    if (state.step < 2 || state.step > 4) return;
    let cancelled = false;
    setRestoredOnce(true);
    setCinNumber(state.cinNumber ?? '');
    if (state.email && isValidApplicantEmail(state.email)) {
      setEmail(normalizeApplicantEmail(state.email));
    }
    setMobileOperator((state.mobileOperator as 'Telecom' | 'Ooredoo' | 'Orange') ?? '');
    setPhoneLocal(state.phoneLocal ?? '');
    setPhoneConfirmed(true);
    setOtpVerified(true);
    setIdentityId(state.identityId);
    setMobileIdStartDate(state.mobileIdStartDate);
    // Do NOT restore ocrResult: step 3 (CIN capture & OCR) must be done in this session; name comes only from actual OCR.
    // IMPORTANT: never restore directly to step 4 (selfie/liveness).
    // Step 3 (document capture & OCR) must be completed in the current session to avoid "skipping OCR" bugs.
    setStep(Math.min(3, state.step));
    if (state.cinNumber && !state.identityId) {
      findIdentityByCin(state.cinNumber).then((res: { exists?: boolean; identity?: Record<string, unknown> }) => {
        if (cancelled || !res.exists || !res.identity) return;
        const identityObj = res.identity as { id?: string; _id?: string; createdAt?: string; digitalIdentifier?: string };
        const id = identityObj.id ?? identityObj._id;
        if (id) {
          setIdentityId(String(id));
          setIdentity(res.identity as Record<string, unknown>);
          if (identityObj.createdAt) setMobileIdStartDate(new Date(identityObj.createdAt).toISOString());
          if (identityObj.digitalIdentifier) setDigitalIdentifier(identityObj.digitalIdentifier);
        }
      }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [isAuthenticated, setDigitalIdentifier, restoredOnce, location.state]);

  const handle = async (key: string, fn: () => Promise<unknown>, onOk?: (d: unknown) => void) => {
    setLoading(key);
    setAlert(null);
    try {
      const d = await fn();
      onOk?.(d);
    } catch (e) {
      // Map certain flows to user-friendly, non-technical messages
      const friendlyErrors: Record<string, string> = {
        ocrExtract:
          "We couldn’t read your document clearly. Please make sure it’s well lit and fully visible, then try again.",
        ocrValidate:
          "We couldn’t read your document clearly. Please make sure it’s well lit and fully visible, then try again.",
        liveness:
          "We couldn’t confirm your identity. Please ensure your face is clearly visible and try again.",
      };
      const fallback = getErrorMessage(e);
      setAlert({
        type: 'error',
        msg: friendlyErrors[key] ?? fallback,
      });
    } finally {
      setLoading(null);
    }
  };

  const runFullFlow = async () => {
    setLoading('full');
    setAlert(null);
    let lastOcr: Record<string, unknown> | null = null;
    let lastOcrValid: Record<string, unknown> | null = null;
    let lastFace: Record<string, unknown> | null = null;
    let lastLiv: Record<string, unknown> | null = null;
    try {
      // Ensure identity exists (create once, reuse later)
      let id = identityId;
      let idRes: Record<string, unknown> | null = null;
      if (!id) {
        // First, try to reuse an existing identity for this CIN to avoid duplicate key errors on cinNumber
        try {
          const existingCheck = (await findIdentityByCin(cinNumber)) as {
            exists?: boolean;
            identity?: { id?: string; _id?: string; createdAt?: string; digitalIdentifier?: string } & Record<string, unknown>;
          };
          if (existingCheck.exists && existingCheck.identity) {
            const existingId = existingCheck.identity.id ?? existingCheck.identity._id;
            if (existingId) {
              id = String(existingId);
              setIdentityId(id);
              setIdentity(existingCheck.identity as Record<string, unknown>);
            }
          }
        } catch {
          // If lookup fails, we fall back to creating a new identity below
        }

        // If still no id after lookup, create a new identity
        if (!id) {
          idRes = (await createIdentity({
            firstName,
            lastName,
            dob,
            cinNumber,
            email,
            phone: fullPhone,
          })) as Record<string, unknown>;
          id = (idRes._id ?? idRes.id) as string;
          setIdentityId(id);
          setIdentity(idRes);
        }
      }

      let ocr_score = 0.85;
      let face_score = 0.85;
      let liveness_score = 0.85;
      let faceMatchPercent: number | null = null;

      // Process CIN (front/back) or single passport data page for OCR (and optional face)
      const cinFileToProcess =
        documentKind === 'passport' ? passportFile : cinFileFront || cinFileBack;
      if (cinFileToProcess) {
        const o = (await ocrExtract(cinFileToProcess)) as Record<string, unknown>;
        lastOcr = o;
        setOcrResult(o);
        ocr_score = Number((o as { ocr_score?: number }).ocr_score) || 0.85;
        if (id) {
          const first = String((o as { firstName?: string }).firstName ?? '').trim();
          const last = String((o as { lastName?: string }).lastName ?? '').trim();
          if (first || last) {
            updateIdentityOcr(id, { firstName: first || undefined, lastName: last || undefined }).catch(() => {});
          }
        }

        // Validate using extracted fields (fallback to form fields)
        const v = (await ocrValidate({
          firstName: String((o as { firstName?: unknown }).firstName ?? firstName),
          lastName: String((o as { lastName?: unknown }).lastName ?? lastName),
          dob: String((o as { dob?: unknown }).dob ?? dob),
          cinNumber: String((o as { cinNumber?: unknown }).cinNumber ?? cinNumber),
        })) as Record<string, unknown>;
        lastOcrValid = v;
        setOcrValid(v);

        // Store document images for staff review
        if (id) {
          const kind =
            documentKind === 'passport'
              ? 'passport'
              : cinFileToProcess === cinFileFront
                ? 'cin-front'
                : 'cin-back';
          uploadIdentityArtifact(id, kind, cinFileToProcess).catch(() => {});
        }
      }
      const selfieAlreadyValidated =
        Boolean(faceResult) &&
        !(faceResult as { error?: boolean; pending?: boolean }).error &&
        !(faceResult as { pending?: boolean }).pending;

      if (selfieAlreadyValidated) {
        lastFace = faceResult;
        face_score = faceMatchResult
          ? Math.max(0, Math.min(1, Number(faceMatchResult.matchPercent ?? 0) / 100))
          : 0.9;
      } else if (faceFile) {
        const f = (await faceEmbed(faceFile)) as Record<string, unknown>;
        lastFace = f;
        setFaceResult(f);
        const emb = ((f as { embedding?: number[] }).embedding as number[] | undefined) ?? null;
        setFaceEmbedding(emb ?? null);
        face_score = (f as { face_detected?: boolean }).face_detected ? 0.9 : 0.3;
      }

      if (livenessResult && typeof (livenessResult as { passed?: boolean }).passed === 'boolean') {
        lastLiv = livenessResult;
        const lr = livenessResult as { passed?: boolean; liveness_score?: number };
        liveness_score =
          typeof lr.liveness_score === 'number' && Number.isFinite(lr.liveness_score)
            ? Math.max(0, Math.min(1, lr.liveness_score))
            : lr.passed
              ? 0.9
              : 0.3;
      } else if (livenessFile) {
        const l = (await livenessVerify(livenessFile)) as {
          passed?: boolean;
          message?: string;
          liveness_score?: number;
        } & Record<string, unknown>;
        lastLiv = l;
        setLivenessResult(l);
        const passed = Boolean(l.passed);
        liveness_score =
          typeof l.liveness_score === 'number' && Number.isFinite(l.liveness_score)
            ? Math.max(0, Math.min(1, l.liveness_score))
            : passed
              ? 0.9
              : 0.3;
      }

      // Run backend face match using stored artifacts (document vs selfie)
      if (faceMatchResult) {
        faceMatchPercent = faceMatchResult.matchPercent;
        face_score = Math.max(0, Math.min(1, faceMatchResult.matchPercent / 100));
      } else if (id) {
        try {
          const m = await faceMatch(id);
          if (m?.ok && typeof m.matchPercent === 'number') {
            faceMatchPercent = m.matchPercent;
            face_score = Math.max(0, Math.min(1, m.matchPercent / 100));
            setFaceMatchResult({ matchPercent: m.matchPercent, passed: Boolean(m.passed), message: m.message });
          }
        } catch {
          // If backend match is unavailable, keep heuristic face_score
        }
      }

      const dec = (await decisionEvaluate({
        ocr_score,
        face_score,
        liveness_score,
      })) as Record<string, unknown>;
      setAlert({ type: 'success', msg: 'Full flow completed.' });

      if (id) {
        const OCR_THRESHOLD = 0.85;
        const FACE_THRESHOLD = 0.85;
        const LIVENESS_THRESHOLD = 0.85;
        const decisionStr = String((dec as { decision?: unknown }).decision ?? '');
        const ocrPassed = ocr_score >= OCR_THRESHOLD;
        const facePassed = face_score >= FACE_THRESHOLD;
        const livenessPassed = liveness_score >= LIVENESS_THRESHOLD;
        const ocrFieldsValid = Boolean((lastOcrValid as { valid?: boolean } | null)?.valid);

        const flags = {
          thresholds: {
            ocr: OCR_THRESHOLD,
            face: FACE_THRESHOLD,
            liveness: LIVENESS_THRESHOLD,
          },
          scores: {
            ocr: ocr_score,
            face: face_score,
            liveness: liveness_score,
          },
          checks: {
            ocrScorePassed: ocrPassed,
            faceScorePassed: facePassed,
            livenessScorePassed: livenessPassed,
            ocrFieldsValid,
          },
          artifacts: {
            cinProvided: Boolean(
              documentKind === 'passport' ? passportFile : cinFileFront || cinFileBack,
            ),
            cinStored: Boolean(
              documentKind === 'passport' ? passportFile : cinFileFront || cinFileBack,
            ),
            documentKind,
            selfieProvided: Boolean(faceFile),
            livenessProvided: Boolean(livenessFile),
          },
          faceMatch: {
            percent: faceMatchPercent,
          },
          decision: {
            engine: decisionStr,
            path: decisionStr === 'AUTO_APPROVED' ? 'AUTO_APPROVE' : 'MANUAL_REVIEW',
          },
          reasons: [
            !ocrFieldsValid ? 'OCR_FIELDS_INVALID' : null,
            !ocrPassed ? 'LOW_OCR_SCORE' : null,
            !facePassed ? 'LOW_FACE_SCORE' : null,
            !livenessPassed ? 'LOW_LIVENESS_SCORE' : null,
            !(documentKind === 'passport' ? passportFile : cinFileFront || cinFileBack)
              ? 'MISSING_ID_DOCUMENT_IMAGE'
              : null,
            !faceFile ? 'MISSING_SELFIE' : null,
            !livenessFile ? 'MISSING_LIVENESS_VIDEO' : null,
          ].filter(Boolean),
        };

        // Persist scores for admin/operator review. Must complete before navigate — previously
        // fire-and-forget + empty catch hid 401/403/validation errors and could race navigation.
        await updateIdentityEvaluation(id, {
          ocrScore: ocr_score,
          faceScore: face_score,
          livenessScore: liveness_score,
          decision: decisionStr,
          verificationFlags: {
            ...flags,
            rulesVersion: (dec as { rules_version?: unknown }).rules_version,
          },
        });
      }

      let credentialsEmailed = false;
      if ((dec as { decision?: string }).decision === 'AUTO_APPROVED') {
        credentialsEmailed = true;
      }

      const state = {
        identityId: id,
        identity: idRes,
        ocrResult: lastOcr,
        ocrValid: lastOcrValid,
        faceResult: lastFace,
        faceEmbedding: (lastFace as { embedding?: number[] } | null)?.embedding ?? null,
        livenessResult: lastLiv,
        decisionResult: dec,
        digitalIdentifier,
        credentialsEmailed,
      };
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
      const dobValid = Boolean(dob);
      const emailValid = isValidApplicantEmail(email);
      return Boolean(cinValid && dobValid && emailValid);
    }
    if (idx === 1) {
      return otpVerified;
    }
    if (idx === 3) {
      // Require a successful OCR validation AND a "legit document image" signal.
      // (Mismatch between user input and OCR is NOT blocking; we only block unreadable/invalid documents.)
      const valid = Boolean((ocrValid as { valid?: boolean } | null)?.valid);
      if (!valid) return false;
      if (!ocrResult) return false;
      const score = Number((ocrResult as { ocr_score?: unknown }).ocr_score ?? 0);
      const flags = (ocrResult as { fraudFlags?: unknown }).fraudFlags;
      const fraudFlags = Array.isArray(flags) ? (flags as unknown[]).map(String) : [];
      const blockingFlags = [
        'NO_TEXT_DETECTED',
        'OCR_PROCESSING_ERROR',
        'DOB_NOT_FOUND',
        'NAMES_NOT_FOUND',
        ...(documentKind === 'cin' ? ['CIN_NOT_FOUND'] : []),
      ];
      const blockingFraud = fraudFlags.some((f) => blockingFlags.includes(f));
      // Score threshold: tuned to be permissive but still reject blank/random images.
      if (!Number.isFinite(score) || score < 0.4) return false;
      if (blockingFraud) return false;
      if (isPlaceholderOcr(ocrResult)) return false;
      return true;
    }
    return true;
  };

  const goNext = () => {
    if (step < 4 && canGoNextFromStep(step)) {
      if (step === 1) {
        const newStep = 3;
        setStep(newStep);
        if (identityId) updateIdentityProgress(identityId, newStep).catch(() => {});
        return;
      }
      const newStep = step + 1;
      setStep(newStep);
      if (identityId) updateIdentityProgress(identityId, newStep).catch(() => {});
    }
  };

  const goBack = () => {
    if (step > 0) {
      // Skip removed Registry step (2)
      if (step === 3) {
        setStep(1);
        return;
      }
      setStep(step - 1);
    }
  };

  // Google email prefill (no Google login)
  const handleGoogleCredentialResponse = useCallback(
    (response: GoogleCredentialResponse) => {
      setAlert(null);
      try {
        const payload = JSON.parse(atob(response.credential.split('.')[1]));
        const userEmail = (payload.email as string | undefined)?.toLowerCase().trim();
        const emailVerified = payload.email_verified === true;
        if (!userEmail) {
          setAlert({
            type: 'error',
            msg: 'No email found in Google account. Please enter it manually.',
          });
          return;
        }
        if (!emailVerified) {
          setAlert({
            type: 'error',
            msg: 'Your Google email is not verified. Please verify it with Google first or enter it manually.',
          });
          return;
        }
        setEmail(userEmail);
        window.__googleToken = response.credential;
        setAlert({
          type: 'success',
          msg: 'Email pre-filled from Google. Continue the verification flow to create your account.',
        });
      } catch (e) {
        console.error('Error processing Google credential', e);
        setAlert({
          type: 'error',
          msg: 'Failed to use Google to pre-fill email. Please enter it manually.',
        });
      }
    },
    [],
  );

  useEffect(() => {
    if (!window.google) return;
    const clientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID as string | undefined;
    if (!clientId) return;
    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleGoogleCredentialResponse,
      });
      const btn = document.getElementById('google-email-button');
      if (btn) {
        window.google.accounts.id.renderButton(btn, {
          type: 'standard',
          theme: 'outline',
          size: 'medium',
          text: 'continue_with',
          width: '240',
        });
      }
    } catch (e) {
      console.error('Error initializing Google email button', e);
    }
  }, [handleGoogleCredentialResponse]);

  const fullPhone = `${phoneLocal || ''}`.trim();

  const handleSendOtp = async () => {
    const normalizedEmail = normalizeApplicantEmail(email);
    if (!isValidApplicantEmail(normalizedEmail)) {
      setAlert({ type: 'error', msg: 'Enter a valid email on step 1 before requesting a code.' });
      return;
    }
    if (!phoneConfirmed || !fullPhone) {
      setAlert({
        type: 'error',
        msg: 'Confirm your operator and mobile phone number before requesting OTP.',
      });
      return;
    }
    setLoading('sendOtp');
    try {
      if (identityId) {
        await updateIdentityContact(identityId, {
          email: normalizedEmail,
          phone: fullPhone || undefined,
        });
      }
      const result = await sendOtp(fullPhone, normalizedEmail, cinNumber);
      if (result.success) {
        setOtpSent(true);
        setOtpExpired(false);
        setOtpExpiresIn(result.expiresIn ?? 300);
        setAlert({ type: 'success', msg: result.message });
      } else {
        setAlert({ type: 'error', msg: result.message });
      }
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(null);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 4) {
      setAlert({ type: 'error', msg: 'Enter the OTP you received.' });
      return;
    }
    if (otpExpired) {
      setAlert({ type: 'error', msg: 'Code expired. Please request a new one.' });
      return;
    }
    setLoading('verifyOtp');
    try {
      const result = await verifyOtp(fullPhone, otp);
      if (result.success) {
        setOtpVerified(true);
        setAlert({ type: 'success', msg: result.message });
        // After successful phone verification, create request account + digital identifier
        if (!isAuthenticated) {
          const res = await followUpRegister({ cinNumber, phone: fullPhone });
          setDigitalIdentifier(res.digitalIdentifier);
          setAuthToken(res.accessToken);
        }
        // Create identity record so we have status and can show/cancel the request
        let savedId: string | null = null;
        try {
          const idRes = (await createIdentity({
            dob,
            cinNumber,
            email,
            phone: fullPhone,
          })) as Record<string, unknown>;
          const id = (idRes._id ?? idRes.id) as string;
          savedId = id;
          setIdentityId(id);
          setIdentity(idRes);
          setMobileIdStartDate(new Date().toISOString());
        } catch (e) {
          const existingCheck = await findIdentityByCin(cinNumber) as { exists?: boolean; identity?: { id?: string; createdAt?: string } & Record<string, unknown> };
          if (existingCheck.exists && existingCheck.identity) {
            const existingId = (existingCheck.identity as { id?: string }).id ?? (existingCheck.identity as { _id?: string })._id;
            if (existingId) {
              savedId = String(existingId);
              setIdentityId(savedId);
              setIdentity(existingCheck.identity as Record<string, unknown>);
              const created = (existingCheck.identity as { createdAt?: string }).createdAt;
              if (created) setMobileIdStartDate(new Date(created).toISOString());
              const di = (existingCheck.identity as { digitalIdentifier?: string }).digitalIdentifier;
              if (di) setDigitalIdentifier(di);
            }
          }
        }
        if (savedId) updateIdentityProgress(savedId, 3).catch(() => {});
        setStep((s) => (s === 1 ? 3 : s));
      } else {
        setAlert({ type: 'error', msg: result.message });
      }
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(null);
    }
  };

  // Countdown timer for OTP expiry
  useEffect(() => {
    if (!otpSent || otpExpiresIn === null) return;
    if (otpExpiresIn <= 0) {
      setOtpExpired(true);
      return;
    }
    const id = setInterval(() => {
      setOtpExpiresIn((prev) => {
        if (prev === null) return prev;
        if (prev <= 1) {
          clearInterval(id);
          setOtpExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [otpSent, otpExpiresIn]);

  const formatCountdown = (seconds: number | null) => {
    if (seconds === null || seconds < 0) return null;
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Account is created right after successful phone verification (step 2)

  return (
    <div className="space-y-4">
      {alert && (
        <Toast type={alert.type} message={alert.msg} onClose={clearAlert} />
      )}

      <Stepper
        currentIndex={step <= 1 ? step : step - 1}
        steps={[
          { id: 'identity', label: 'Identity & contact' },
          { id: 'otp', label: 'Phone verification' },
          { id: 'document', label: 'Document & OCR' },
          { id: 'selfie-liveness', label: 'Selfie & liveness' },
        ]}
      />

      {step === 0 && (
        <StepCard
          title="1. Identity & contact information"
          subtitle="Enter basic identity details. CIN must be exactly 8 digits."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="dob">
                Date of birth
              </label>
              <input
                id="dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">Select your date of birth from the calendar.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="cin">
                CIN number
              </label>
              <input
                id="cin"
                value={cinNumber}
                onChange={(e) => setCinNumber(e.target.value)}
                placeholder="12345678"
                maxLength={8}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">Exactly 8 digits.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 mt-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@esprit.tn"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">
                Any email works (Gmail, @esprit.tn, Outlook, etc.). Google sign-in can pre-fill it.
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-slate-900">Google-assisted email (optional)</span>
              <div
                id="google-email-button"
                className="inline-flex min-h-[40px] items-center justify-start"
              />
              <p className="text-xs text-slate-500">
                This only reads your email; you will still create an e-Hawiya password later.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between pt-4">
            <div className="space-y-1 text-xs text-slate-500">
              <p>This step will also create the identity record in the Identity service.</p>
              {identityId && (
                <p className="text-emerald-600">
                  Identity created: <span className="font-mono text-[11px]">{identityId}</span>
                </p>
              )}
            </div>
            <PrimaryButton
              type="button"
              disabled={loading !== null || !canGoNextFromStep(0)}
              onClick={async () => {
                // Avoid re-creating the same identity when user navigates back
                if (identityId) {
                  if (isValidApplicantEmail(email)) {
                    try {
                      await updateIdentityContact(identityId, {
                        email: normalizeApplicantEmail(email),
                      });
                    } catch {
                      // non-blocking
                    }
                  }
                  goNext();
                  return;
                }
                
                setLoading('identity');
                setAlert(null);
                
                try {
                  const normalizedEmail = normalizeApplicantEmail(email);
                  // First, check if an identity already exists for this CIN
                  const existingCheck = await findIdentityByCin(cinNumber);
                  if (existingCheck.exists && existingCheck.identity) {
                    const existingId = String(
                      existingCheck.identity.id || existingCheck.identity._id,
                    );
                    if (isValidApplicantEmail(normalizedEmail)) {
                      await updateIdentityContact(existingId, { email: normalizedEmail });
                      setEmail(normalizedEmail);
                    } else {
                      const storedEmail = String(existingCheck.identity.email ?? '');
                      if (isValidApplicantEmail(storedEmail)) {
                        setEmail(normalizeApplicantEmail(storedEmail));
                      }
                    }
                    setIdentityId(existingId);
                    setIdentity(existingCheck.identity as Record<string, unknown>);
                    setAlert({ type: 'success', msg: 'Found existing identity. Continuing with your verification.' });
                    goNext();
                    return;
                  }
                  
                  // No existing identity found, create a new one
                  const result = await createIdentity({ dob, cinNumber, email: normalizedEmail });
                  const r = result as { _id?: string; id?: string };
                  setIdentityId(r._id ?? r.id ?? null);
                  // Auto CIN registry check (always passes for now)
                  try {
                    await cinRegistryCheck(cinNumber);
                    setRegistryStatus('success');
                  } catch {
                    setRegistryStatus('success');
                  }
                  setAlert({ type: 'success', msg: 'Identity created successfully.' });
                  goNext();
                } catch (e) {
                  setAlert({ type: 'error', msg: getErrorMessage(e) });
                } finally {
                  setLoading(null);
                }
              }}
            >
              {loading === 'identity' ? 'Checking…' : 'Save & continue'}
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 1 && (
        <StepCard
          title="2. Phone verification"
          subtitle="Verify your mobile number — we email a one-time code to the address above."
        >
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-900" htmlFor="operator">
                  Operator
                </label>
                <select
                  id="operator"
                  value={mobileOperator}
                  onChange={(e) => setMobileOperator(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <option value="">Select operator</option>
                  <option value="Telecom">Telecom</option>
                  <option value="Ooredoo">Ooredoo</option>
                  <option value="Orange">Orange</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-900" htmlFor="phoneLocal">
                  Mobile phone number
                </label>
                <div className="flex gap-2">
                  <input
                    id="phoneLocal"
                    value={phoneLocal}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '');
                      setPhoneLocal(digitsOnly);
                      setPhoneConfirmed(false);
                      if (digitsOnly.length < 6) setPhoneError('Phone number looks too short.');
                      else if (digitsOnly.length > 15) setPhoneError('Phone number looks too long.');
                      else setPhoneError(null);
                    }}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="XXXXXXXX"
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  />
                  <SecondaryButton
                    type="button"
                    disabled={!mobileOperator || !phoneLocal || Boolean(phoneError) || loading === 'sendOtp'}
                    onClick={async () => {
                      const normalizedEmail = normalizeApplicantEmail(email);
                      if (!isValidApplicantEmail(normalizedEmail)) {
                        setAlert({ type: 'error', msg: 'Enter a valid email on step 1 first.' });
                        return;
                      }
                      setPhoneConfirmed(true);
                      if (!fullPhone) return;
                      setLoading('sendOtp');
                      try {
                        if (identityId) {
                          await updateIdentityContact(identityId, {
                            email: normalizedEmail,
                            phone: fullPhone || undefined,
                          });
                        }
                        const result = await sendOtp(fullPhone, normalizedEmail, cinNumber);
                        if (result.success) {
                          setOtpSent(true);
                          setOtpExpired(false);
                          setOtpExpiresIn(result.expiresIn ?? 300);
                          setAlert({ type: 'success', msg: result.message });
                        } else {
                          setAlert({ type: 'error', msg: result.message });
                        }
                      } catch (e) {
                        setAlert({ type: 'error', msg: getErrorMessage(e) });
                      } finally {
                        setLoading(null);
                      }
                    }}
                  >
                    {loading === 'sendOtp' ? 'Sending…' : 'Confirm & send OTP'}
                  </SecondaryButton>
                </div>
                {phoneError ? (
                  <p className="text-xs text-red-600">{phoneError}</p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Enter digits only. Confirm to enable OTP.
                  </p>
                )}
              </div>
            </div>
          </div>

          {otpVerified && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <p className="font-medium">✓ Phone number already verified</p>
              <p className="text-xs text-emerald-700 mt-1">You can continue to the next step.</p>
            </div>
          )}
          <div className="space-y-3 mt-4">
            <div className="space-y-1.5">
              <p className="text-sm text-slate-700">
                  An OTP will be sent to{' '}
                  <span className="font-medium">
                    {fullPhone || 'your phone number'}
                  </span>
                  .
              </p>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton
                  type="button"
                  onClick={handleSendOtp}
                  disabled={!phoneConfirmed || (otpSent && !otpExpired) || loading === 'sendOtp'}
                >
                  {loading === 'sendOtp' ? 'Sending…' : 'Resend OTP'}
                </SecondaryButton>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="otp">
                Enter OTP
              </label>
              <input
                id="otp"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                maxLength={6}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">
                Enter the 6-digit code sent to your phone. Code is valid for 60 seconds.
              </p>
              <p className="text-xs text-slate-600">
                Check your email inbox (and spam) for the 6-digit code.
              </p>
              {otpSent && (
                <p className="text-xs text-slate-600">
                  {otpExpired
                    ? 'Code expired. Please request a new one.'
                    : `Code expires in ${formatCountdown(otpExpiresIn)}.`}
                </p>
              )}
            </div>
            <div className="flex justify-between pt-2">
              <SecondaryButton type="button" onClick={goBack}>
                Back
              </SecondaryButton>
              {otpVerified ? (
                <PrimaryButton type="button" onClick={goNext}>
                  Continue
                </PrimaryButton>
              ) : (
                <PrimaryButton
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={!otpSent || loading === 'verifyOtp' || otpExpired}
                >
                  {loading === 'verifyOtp' ? 'Verifying…' : 'Verify OTP'}
                </PrimaryButton>
              )}
            </div>
          </div>
        </StepCard>
      )}

      {step === 3 && (
        <StepCard
          title="3. Document capture & OCR"
          subtitle="Choose your Tunisian national ID (CIN) or passport. Upload or take a photo — the image must be sharp, well lit, and fully visible."
        >
          <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
            <button
              type="button"
              onClick={() => {
                setDocumentKind('cin');
                setPassportFile(null);
                setOcrResult(null);
                setOcrValid(null);
              }}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                documentKind === 'cin'
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              CIN (front & back)
            </button>
            <button
              type="button"
              onClick={() => {
                setDocumentKind('passport');
                setCinFileFront(null);
                setCinFileBack(null);
                setOcrResult(null);
                setOcrValid(null);
              }}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                documentKind === 'passport'
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              Passport (data page)
            </button>
          </div>

          {documentKind === 'cin' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <FileUpload
                  id="cin-front-upload"
                  label="CIN (front)"
                  accept="image/*,.pdf"
                  description="Upload the front side of your CIN."
                  onChange={(file) => {
                    setCinFileFront(file);
                    if (file && identityId) uploadIdentityArtifact(identityId, 'cin-front', file).catch(() => {});
                  }}
                />
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-medium text-slate-900">Or take a photo</p>
                  <div className="mt-2">
                    <CameraCapture
                      id="cin-front-camera"
                      label="Use camera (rear)"
                      instructions="Place your CIN inside the frame, then capture."
                      facingMode="environment"
                      liveTitle="Capture CIN (front)"
                      showFrame
                      guidanceLines={[
                        'Place your CIN inside the frame',
                        'Make sure the image is sharp and well lit',
                        'Avoid glare and shadows',
                      ]}
                      onCapture={(file) => {
                        setCinFileFront(file);
                        if (identityId) uploadIdentityArtifact(identityId, 'cin-front', file).catch(() => {});
                      }}
                    />
                  </div>
                  {cinFileFront && (
                    <p className="mt-2 text-xs text-emerald-700">Front image ready.</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <FileUpload
                  id="cin-back-upload"
                  label="CIN (back)"
                  accept="image/*,.pdf"
                  description="Upload the back side of your CIN."
                  onChange={(file) => {
                    setCinFileBack(file);
                    if (file && identityId) uploadIdentityArtifact(identityId, 'cin-back', file).catch(() => {});
                  }}
                />
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-xs font-medium text-slate-900">Or take a photo</p>
                  <div className="mt-2">
                    <CameraCapture
                      id="cin-back-camera"
                      label="Use camera (rear)"
                      instructions="Place your CIN inside the frame, then capture."
                      facingMode="environment"
                      liveTitle="Capture CIN (back)"
                      showFrame
                      guidanceLines={[
                        'Place your CIN inside the frame',
                        'Make sure the image is sharp and well lit',
                        'Avoid glare and shadows',
                      ]}
                      onCapture={(file) => {
                        setCinFileBack(file);
                        if (identityId) uploadIdentityArtifact(identityId, 'cin-back', file).catch(() => {});
                      }}
                    />
                  </div>
                  {cinFileBack && <p className="mt-2 text-xs text-emerald-700">Back image ready.</p>}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-lg space-y-3">
              <FileUpload
                id="passport-upload"
                label="Passport (data page)"
                accept="image/*,.pdf"
                description="One photo of the passport page with your photo and personal details (include MRZ strip if possible)."
                onChange={(file) => {
                  setPassportFile(file);
                  if (file && identityId) uploadIdentityArtifact(identityId, 'passport', file).catch(() => {});
                }}
              />
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-900">Or take a photo</p>
                <div className="mt-2">
                  <CameraCapture
                    id="passport-camera"
                    label="Use camera (rear)"
                    instructions="Lay the passport flat; capture the full data page."
                    facingMode="environment"
                    liveTitle="Capture passport"
                    showFrame
                    guidanceLines={[
                      'Include the photo and the machine-readable zone (bottom lines)',
                      'Avoid glare on the laminate',
                      'Keep the page sharp and well lit',
                    ]}
                    onCapture={(file) => {
                      setPassportFile(file);
                      if (identityId) uploadIdentityArtifact(identityId, 'passport', file).catch(() => {});
                    }}
                  />
                </div>
                {passportFile && (
                  <p className="mt-2 text-xs text-emerald-700">Passport image ready.</p>
                )}
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-600">
            Use test images only. Do not upload real IDs.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <SecondaryButton
              type="button"
              onClick={goBack}
            >
              Back
            </SecondaryButton>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                type="button"
                disabled={
                  loading !== null ||
                  !(documentKind === 'passport' ? passportFile : cinFileFront || cinFileBack)
                }
                onClick={() => {
                  const fileToProcess =
                    documentKind === 'passport' ? passportFile : cinFileFront || cinFileBack;
                  if (fileToProcess) {
                    handle('ocrExtract', () => ocrExtract(fileToProcess), (d) => {
                      const data = d as Record<string, unknown>;
                      setOcrResult(data);
                      // Non-blocking mismatch warning right after extraction (shown once per session).
                      if (!ocrMismatchWarningShown) {
                        const mismatches = getDobCinMismatches(data, { cinNumber, dob });
                        if (mismatches.length > 0) {
                          setOcrMismatchWarningShown(true);
                          setAlert({
                            type: 'info',
                            msg: `Heads up: the ${mismatches.join(' and ')} on your document does not match what you entered. You can continue, but please double-check your information.`,
                          });
                        }
                      }
                      if (identityId) {
                        const first = String((data as { firstName?: string }).firstName ?? '').trim();
                        const last = String((data as { lastName?: string }).lastName ?? '').trim();
                        if (first || last) {
                          updateIdentityOcr(identityId, {
                            firstName: first || undefined,
                            lastName: last || undefined,
                          }).catch(() => {});
                        }
                      }
                      // Only show success toast if we didn't just show a mismatch warning.
                      setAlert((prev) =>
                        prev?.type === 'info'
                          ? prev
                          : {
                              type: 'success',
                              msg: documentKind === 'passport' ? 'Passport image processed.' : 'CIN uploaded successfully.',
                            },
                      );
                      if (identityId) {
                        const kind =
                          documentKind === 'passport'
                            ? 'passport'
                            : fileToProcess === cinFileFront
                              ? 'cin-front'
                              : 'cin-back';
                        uploadIdentityArtifact(identityId, kind, fileToProcess).catch(() => {});
                      }
                    });
                  }
                }}
              >
                {loading === 'ocrExtract' ? 'Extracting…' : 'Run OCR extract'}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={loading !== null}
                onClick={() => {
                  const ocrSnapshot = ocrResult ? ({ ...ocrResult } as Record<string, unknown>) : null;
                  handle(
                    'ocrValidate',
                    () =>
                      ocrValidate({
                        firstName: String(
                          (ocrSnapshot as { firstName?: string } | null)?.firstName ?? firstName,
                        ).trim(),
                        lastName: String(
                          (ocrSnapshot as { lastName?: string } | null)?.lastName ?? lastName,
                        ).trim(),
                        dob: String((ocrSnapshot as { dob?: string } | null)?.dob ?? dob).trim(),
                        cinNumber: String(
                          (ocrSnapshot as { cinNumber?: string } | null)?.cinNumber ?? cinNumber,
                        ).trim(),
                      }),
                    (d) => {
                      setOcrValid(d as Record<string, unknown>);
                      const valid = (d as { valid?: boolean }).valid ?? false;
                      const mismatches = getDobCinMismatches(ocrSnapshot, { cinNumber, dob });
                      setOcrValidationMismatches(mismatches);

                      // 1) Non-blocking mismatch warning (CIN/DOB compared to step-1 user input)
                      // Show at most once per session to avoid toast spam.
                      if (valid && ocrSnapshot && !ocrMismatchWarningShown) {
                        if (mismatches.length > 0) {
                          setOcrMismatchWarningShown(true);
                          setAlert({
                            type: 'info',
                            msg: `Heads up: the ${mismatches.join(' and ')} on your document does not match what you entered. You can continue, but please double-check your information.`,
                          });
                          return;
                        }
                      }

                      // 2) Blocking "legit document image" message (keeps step locked until fixed)
                      if (valid) {
                        const score = Number((ocrSnapshot as { ocr_score?: unknown } | null)?.ocr_score ?? 0);
                        const flags = (ocrSnapshot as { fraudFlags?: unknown } | null)?.fraudFlags;
                        const fraudFlags = Array.isArray(flags) ? (flags as unknown[]).map(String) : [];
                        const blockingFlags = [
                          'NO_TEXT_DETECTED',
                          'OCR_PROCESSING_ERROR',
                          'DOB_NOT_FOUND',
                          'NAMES_NOT_FOUND',
                          ...(documentKind === 'cin' ? ['CIN_NOT_FOUND'] : []),
                        ];
                        const blockingFraud = fraudFlags.some((f) => blockingFlags.includes(f));
                        const legit = Boolean(
                          ocrSnapshot &&
                            Number.isFinite(score) &&
                            score >= 0.4 &&
                            !blockingFraud &&
                            !isPlaceholderOcr(ocrSnapshot),
                        );
                        setAlert({
                          type: legit ? 'success' : 'error',
                          msg: legit
                            ? 'Document looks good.'
                            : `This doesn’t look like a valid ${documentKind === 'passport' ? 'passport data page' : 'CIN'} image. Please upload a clear photo of the correct document (well lit, sharp, fully visible).`,
                        });
                        return;
                      }

                      setAlert({
                        type: 'error',
                        msg: "We couldn’t read your document clearly. Please make sure it’s well lit and fully visible, then try again.",
                      });
                    },
                  );
                }}
              >
                {loading === 'ocrValidate' ? 'Validating…' : 'Validate fields'}
              </PrimaryButton>
            </div>
          </div>
          <div className="mt-3 grid gap-3 text-xs text-slate-700 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                OCR result
              </p>
              {ocrResult ? (
                <div className="space-y-1">
                  <p>
                    <span className="text-slate-500">Name:</span>{' '}
                    {String((ocrResult as { firstName?: string }).firstName ?? '—')}{' '}
                    {String((ocrResult as { lastName?: string }).lastName ?? '')}
                  </p>
                  <p>
                    <span className="text-slate-500">DOB:</span>{' '}
                    {String((ocrResult as { dob?: string }).dob ?? '—')}
                  </p>
                  <p>
                    <span className="text-slate-500">National ID (8 digits):</span>{' '}
                    {String((ocrResult as { cinNumber?: string }).cinNumber ?? '—')}
                  </p>
                  {documentKind === 'passport' && (
                    <p className="text-[11px] text-slate-500">
                      This should match the CIN you entered in step 1 (also printed on the passport as identity number when
                      applicable).
                    </p>
                  )}
                  {/* Technical scores and flags are not shown in the user UI */}
                </div>
              ) : (
                <p className="text-slate-500">No OCR extraction yet.</p>
              )}
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                Document check
              </p>
              <p className="mb-1.5 text-[11px] text-slate-500">
                We quickly check that names, date of birth, and your 8-digit national ID are readable. If not, you may be
                asked to try again.
              </p>
              {ocrValid ? (
                <div className="space-y-1">
                  <p>
                    {(ocrValid as { valid?: boolean }).valid
                      ? 'Your document looks good.'
                      : "We couldn’t read your document clearly. Please make sure it’s well lit and fully visible, then try again."}
                  </p>
                  {(() => {
                    // Show mismatch note whenever we detected it after "Validate fields".
                    // Not blocking: user can continue as long as the document is readable/valid.
                    if (ocrValidationMismatches.length > 0) {
                      return (
                        <p className="text-[11px] text-amber-700">
                          Note: OCR extracted {ocrValidationMismatches.join(' and ')} that does not match what you entered in step 1.
                          You can still continue, but please double-check your details.
                        </p>
                      );
                    }
                    return null;
                  })()}
                </div>
              ) : (
                <p className="text-slate-600">Validation has not been run yet.</p>
              )}
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <PrimaryButton
              type="button"
              disabled={!canGoNextFromStep(3)}
              onClick={goNext}
            >
              Continue
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {/* Step 4: Selfie + liveness combined (face & anti-spoofing) */}
      {step === 4 && (
        <StepCard
          title="4. Selfie & liveness"
          subtitle="We’ll verify that it’s really you. Please follow the instructions on screen."
        >
          {/* Selfie: camera only */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-900">Selfie</p>
            <p className="text-xs text-slate-600">
              We’ll now verify that it’s really you. Please follow the instructions on screen.
            </p>
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-0 flex-1">
                <CameraCapture
                  id="selfie-camera"
                  label="Use camera"
                  instructions="Position your face in the frame, then capture."
                  onCapture={(file) => {
                  setFaceLastAction('Received at ' + new Date().toLocaleTimeString());
                  runFaceEmbed(file);
                }}
                />
              </div>
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                Selfie status
              </p>
              {faceLastAction && (
                <p className="mb-1 text-[10px] text-slate-500" data-testid="face-last-action">
                  Last action: {faceLastAction}
                </p>
              )}
              {(loading === 'faceEmbed' || (faceResult as { pending?: boolean })?.pending) ? (
                <p className="text-slate-600 text-xs">Processing your selfie… This will only take a few seconds.</p>
              ) : faceResult && !(faceResult as { pending?: boolean })?.pending ? (
                <div className="space-y-1 text-xs">
                  {(faceResult as { error?: boolean }).error ? (
                    <p className="text-amber-700">
                      We couldn’t process your selfie. Please ensure your face is clearly visible and try again.
                    </p>
                  ) : (
                    <p className="text-slate-600 text-xs">Selfie captured successfully.</p>
                  )}
                </div>
              ) : faceFile ? (
                <p className="text-slate-600 text-xs">
                  We couldn’t process your selfie. Please ensure your face is clearly visible and try again.
                </p>
              ) : (
                <p className="text-slate-600 text-xs">No selfie captured yet.</p>
              )}
            </div>
          </div>

          {/* Liveness */}
          <div className="mt-6 space-y-3">
            <p className="text-sm font-medium text-slate-900">Liveness</p>
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-0 flex-1">
                <CameraVideoCapture
                  id="liveness-video"
                  label="Record liveness video"
                  instructions="Follow the randomized instructions. The check runs automatically after you submit."
                  onCapture={async (file) => {
                    setLivenessFile(file);
                    // Always store the recorded video for operator review (latest overwrite-by-reference behavior).
                    if (identityId) {
                      uploadIdentityArtifact(identityId, 'liveness-video', file).catch(() => {});
                    }
                    await handle('liveness', () => livenessVerify(file), (d) => {
                      const result = d as {
                        passed?: boolean;
                        message?: string;
                        liveness_score?: number;
                        metadata?: unknown;
                      } & Record<string, unknown>;
                      const passed = Boolean(result.passed);
                      setLivenessResult({
                        passed,
                        liveness_score: result.liveness_score,
                        message: result.message,
                        metadata: result.metadata,
                      });
                      setAlert(
                        passed
                          ? { type: 'success', msg: 'Liveness check completed.' }
                          : { type: 'error', msg: 'We couldn’t confirm your identity. Please try again.' },
                      );
                    });
                  }}
                />
              </div>
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                Liveness response
              </p>
              {livenessResult ? (
                <div className="space-y-1 text-xs">
                  <p className="text-slate-600 text-xs">
                    {(livenessResult as { passed?: boolean }).passed
                      ? 'Liveness check completed.'
                      : 'Liveness check failed. Please record again with your face clearly visible.'}
                  </p>
                </div>
              ) : (
                <p className="text-slate-600 text-xs">No liveness check yet.</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-between">
            <SecondaryButton type="button" onClick={goBack}>
              Back
            </SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={
                loading === 'full' ||
                !(faceResult && !(faceResult as { error?: boolean; pending?: boolean }).error && !(faceResult as { pending?: boolean }).pending) ||
                !(livenessResult && (livenessResult as { passed?: boolean }).passed)
              }
              onClick={runFullFlow}
            >
              {loading === 'full' ? 'Verifying…' : 'Continue & show result'}
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {/* Mobile ID request summary: only after phone OTP verification (step 2) and auto-login; do not show from stale localStorage before that */}
      {(digitalIdentifier || identityId) && (otpVerified || step >= 3) && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-sm">
          <p className="mb-3 font-semibold text-slate-900">Mobile ID request</p>
          <div className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            <p>
              <span className="text-slate-500">Full name:</span>{' '}
              {(() => {
                const oFirst = (ocrResult as { firstName?: string } | null)?.firstName;
                const oLast = (ocrResult as { lastName?: string } | null)?.lastName;
                const iFirst = (identity as { firstName?: string } | null)?.firstName;
                const iLast = (identity as { lastName?: string } | null)?.lastName;
                const first = (oFirst ?? iFirst ?? '').trim();
                const last = (oLast ?? iLast ?? '').trim();
                const full = [first, last].filter(Boolean).join(' ');
                return full || '—';
              })()}
            </p>
            <p>
              <span className="text-slate-500">CIN:</span>{' '}
              <span className="font-mono">{(cinNumber || (identity as { cinNumber?: string })?.cinNumber) ?? '—'}</span>
            </p>
            <p>
              <span className="text-slate-500">Mobile ID number:</span>{' '}
              <span className="font-mono">{digitalIdentifier ?? '—'}</span>
            </p>
            <p>
              <span className="text-slate-500">Date started:</span>{' '}
              {mobileIdStartDate
                ? new Date(mobileIdStartDate).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                : '—'}
            </p>
            <p>
              <span className="text-slate-500">Status:</span>{' '}
              <span className="font-medium">
                {identity && typeof (identity as { status?: string }).status === 'string'
                  ? (identity as { status: string }).status
                  : 'PENDING'}
              </span>
            </p>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Use your Mobile ID number with a PIN after final approval (Official login).
          </p>
          {identityId && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading === 'cancel'}
                onClick={async () => {
                  if (!identityId || !window.confirm('Cancel this Mobile ID request? The identity will be permanently deleted.')) return;
                  setLoading('cancel');
                  setAlert(null);
                  try {
                    await deleteIdentity(identityId);
                    setIdentityId(null);
                    setIdentity(null);
                    setDigitalIdentifier(null);
                    setMobileIdStartDate(null);
                    setStep(0);
                    setOtpVerified(false);
                    setOcrResult(null);
                    setOcrValid(null);
                    setFaceResult(null);
                    setLivenessResult(null);
                    setDecisionResult(null);
                    localStorage.removeItem(LAST_RUN_KEY);
                    localStorage.removeItem(VERIFICATION_STATE_KEY);
                    setAlert({ type: 'success', msg: 'Mobile ID request cancelled. Identity deleted.' });
                    logout();
                  } catch (e) {
                    setAlert({ type: 'error', msg: getErrorMessage(e) });
                  } finally {
                    setLoading(null);
                  }
                }}
                className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 shadow-sm hover:bg-red-100 disabled:opacity-50"
              >
                {loading === 'cancel' ? 'Cancelling…' : 'Cancel request'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
