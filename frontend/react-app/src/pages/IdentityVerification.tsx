import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  createIdentity,
  cinRegistryCheck,
  ocrExtract,
  ocrValidate,
  faceEmbed,
  faceCompare,
  livenessVerify,
  decisionEvaluate,
  getErrorMessage,
  sendOtp,
  verifyOtp,
  findIdentityByCin,
  followUpRegister,
  issueOfficialPin,
  deleteIdentity,
  updateIdentityProgress,
  updateIdentityOcr,
} from '../api';
import { Toast } from '../components/Toast';
import { Stepper } from '../components/Stepper';
import { StepCard } from '../components/StepCard';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { FileUpload } from '../components/FileUpload';
import { CameraCapture } from '../components/CameraCapture';
import { CameraVideoCapture } from '../components/CameraVideoCapture';
import { StatusBadge } from '../components/StatusBadge';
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

type VerificationState = {
  step: number;
  cinNumber: string;
  mobileOperator: string;
  phoneLocal: string;
  identityId: string | null;
  mobileIdStartDate: string | null;
  /* Do NOT persist ocrResult: step 3 (CIN/OCR) must be done in this session; full name comes only from actual OCR. */
};

export function IdentityVerification() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login: setAuthToken } = useAuth();
  const [loading, setLoading] = useState<string | null>(null);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [step, setStep] = useState(0); // 0..6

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
  const [cinFileFront, setCinFileFront] = useState<File | null>(null);
  const [cinFileBack, setCinFileBack] = useState<File | null>(null);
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

  // Face
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [faceResult, setFaceResult] = useState<Record<string, unknown> | null>(null);
  const [, setFaceEmbedding] = useState<number[] | null>(null);
  const [faceCompareResult, setFaceCompareResult] = useState<Record<string, unknown> | null>(null);
  const [faceLastAction, setFaceLastAction] = useState<string>('');
  // Liveness
  const [livenessFile, setLivenessFile] = useState<File | null>(null);
  const [livenessResult, setLivenessResult] = useState<Record<string, unknown> | null>(null);

  // Decision
  const [decisionResult, setDecisionResult] = useState<Record<string, unknown> | null>(null);

  // No password / PIN at this stage (per Mobile ID flow)

  const clearAlert = () => setAlert(null);

  // Run face embed when user confirms selfie (called directly from CameraCapture onCapture)
  const runFaceEmbed = useCallback((file: File) => {
    const log = typeof window !== 'undefined' ? (msg: string, ...args: unknown[]) => console.log('[Face]', msg, ...args) : () => {};
    log('runFaceEmbed START', file?.name, file?.size);
    const actionTime = new Date().toLocaleTimeString();
    setFaceLastAction(`Sent at ${actionTime}`);
    setFaceFile(file);
    setFaceResult({ pending: true });
    setLoading('faceEmbed');
    setAlert(null);
    log('runFaceEmbed: calling faceEmbed()');
    faceEmbed(file)
      .then((d) => {
        log('runFaceEmbed: request OK', (d as { face_detected?: boolean })?.face_detected);
        const data = d as Record<string, unknown>;
        const r = data as { embedding?: number[] };
        setFaceResult(data);
        setFaceEmbedding(r.embedding ?? null);
        setAlert({ type: 'success', msg: 'Face embedding done.' });
      })
      .catch((e) => {
        console.error('[Face] runFaceEmbed: request failed', e);
        const msg = getErrorMessage(e);
        setFaceResult({
          face_detected: false,
          embedding_dim: 0,
          error: true,
          message: msg,
        });
        setAlert({ type: 'error', msg });
      })
      .finally(() => setLoading(null));
  }, []);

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
        mobileOperator,
        phoneLocal,
        identityId: id,
        mobileIdStartDate,
      };
      window.localStorage.setItem(VERIFICATION_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [step, digitalIdentifier, identityId, cinNumber, mobileOperator, phoneLocal, mobileIdStartDate]);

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
            const stepToRestore = Math.min(6, Math.max(2, identityObj.lastStep ?? 2));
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
    if (state.step < 2 || state.step > 6) return;
    let cancelled = false;
    setRestoredOnce(true);
    setCinNumber(state.cinNumber ?? '');
    setMobileOperator((state.mobileOperator as 'Telecom' | 'Ooredoo' | 'Orange') ?? '');
    setPhoneLocal(state.phoneLocal ?? '');
    setPhoneConfirmed(true);
    setOtpVerified(true);
    setIdentityId(state.identityId);
    setMobileIdStartDate(state.mobileIdStartDate);
    // Do NOT restore ocrResult: step 3 (CIN capture & OCR) must be done in this session; name comes only from actual OCR.
    setStep(state.step);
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
      setAlert({ type: 'success', msg: 'Done.' });
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) });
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
    let lastFaceCompare: Record<string, unknown> | null = null;
    try {
      // Ensure identity exists (create once, reuse later)
      let id = identityId;
      let idRes: Record<string, unknown> | null = null;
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

      let ocr_score = 0.85;
      let face_score = 0.85;
      let liveness_score = 0.85;
      let docEmbedding: number[] | null = null;
      let selfieEmbedding: number[] | null = null;

      // Process CIN front (or back if front not available) for OCR (and optional face)
      const cinFileToProcess = cinFileFront || cinFileBack;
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

        // Optional: extract a reference face embedding from the CIN image for 1:1 comparison
        try {
          const docFace = (await faceEmbed(cinFileToProcess)) as Record<string, unknown>;
          const emb = ((docFace as { embedding?: number[] }).embedding as number[] | undefined) ?? null;
          if (Array.isArray(emb) && emb.length > 0) {
            docEmbedding = emb;
          }
        } catch {
          // If face extraction on CIN fails, we simply skip face comparison
        }
      }
      if (faceFile) {
        const f = (await faceEmbed(faceFile)) as Record<string, unknown>;
        lastFace = f;
        setFaceResult(f);
        const emb = ((f as { embedding?: number[] }).embedding as number[] | undefined) ?? null;
        setFaceEmbedding(emb ?? null);
        if (Array.isArray(emb) && emb.length > 0) {
          selfieEmbedding = emb;
        }
        face_score = (f as { face_detected?: boolean }).face_detected ? 0.9 : 0.3;
      }
      if (livenessFile) {
        const l = (await livenessVerify(livenessFile)) as Record<string, unknown>;
        lastLiv = l;
        setLivenessResult(l);
        liveness_score =
          Number((l as { liveness_score?: number }).liveness_score) ?? 0.85;
      }

      // If we have both CIN and selfie embeddings, run a real 1:1 face comparison
      if (docEmbedding && selfieEmbedding) {
        try {
          const cmp = (await faceCompare(docEmbedding, selfieEmbedding)) as Record<string, unknown>;
          lastFaceCompare = cmp;
          setFaceCompareResult(cmp);
          const score = (cmp as { score?: number }).score;
          if (typeof score === 'number') {
            face_score = score;
          }
        } catch {
          // If comparison fails, keep the heuristic face_score
        }
      }

      const dec = (await decisionEvaluate({
        ocr_score,
        face_score,
        liveness_score,
      })) as Record<string, unknown>;
      setDecisionResult(dec);
      setAlert({ type: 'success', msg: 'Full flow completed.' });

      let issuedPin: { digitalIdentifier: string; pin: string } | null = null;
      if ((dec as { decision?: string }).decision === 'AUTO_APPROVED') {
        try {
          issuedPin = await issueOfficialPin();
        } catch {
          // Already issued or not available; ignore
        }
      }

      const state = {
        identityId: id,
        identity: idRes,
        ocrResult: lastOcr,
        ocrValid: lastOcrValid,
        faceResult: lastFace,
        faceEmbedding: (lastFace as { embedding?: number[] } | null)?.embedding ?? null,
        faceCompareResult: lastFaceCompare,
        livenessResult: lastLiv,
        decisionResult: dec,
        digitalIdentifier,
        officialPin: issuedPin,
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
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      return Boolean(cinValid && dobValid && emailValid);
    }
    if (idx === 1) {
      return otpVerified;
    }
    return true;
  };

  const goNext = () => {
    if (step < 6 && canGoNextFromStep(step)) {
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
        if (!userEmail.endsWith('@gmail.com')) {
          setAlert({
            type: 'error',
            msg: 'Only Gmail accounts are allowed. Please use a Gmail address.',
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
          msg: 'Gmail address pre-filled from Google. Continue the verification flow to create your account.',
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
    if (!phoneConfirmed || !fullPhone) {
      setAlert({
        type: 'error',
        msg: 'Confirm your operator and mobile phone number before requesting OTP.',
      });
      return;
    }
    setLoading('sendOtp');
    try {
      const result = await sendOtp(fullPhone);
      if (result.success) {
        setOtpSent(true);
        setOtpExpired(false);
        setOtpExpiresIn(result.expiresIn ?? 60);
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
          { id: 'cin', label: 'CIN capture & OCR' },
          { id: 'selfie-liveness', label: 'Selfie & liveness' },
          { id: 'review', label: 'Review & submit' },
          { id: 'result', label: 'Result' },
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
                placeholder="user@gmail.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">
                Use a Gmail address. You can also use Google to pre-fill it.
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
                  goNext();
                  return;
                }
                
                setLoading('identity');
                setAlert(null);
                
                try {
                  // First, check if an identity already exists for this CIN
                  const existingCheck = await findIdentityByCin(cinNumber);
                  if (existingCheck.exists && existingCheck.identity) {
                    const existingId = existingCheck.identity.id || existingCheck.identity._id;
                    setIdentityId(existingId);
                    setIdentity(existingCheck.identity as Record<string, unknown>);
                    setAlert({ type: 'success', msg: 'Found existing identity. Continuing with your verification.' });
                    goNext();
                    return;
                  }
                  
                  // No existing identity found, create a new one
                  const result = await createIdentity({ dob, cinNumber, email });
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
          subtitle="Verify your mobile phone number with a one-time code (OTP). OTP is mocked (always 123456)."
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
                      setPhoneConfirmed(true);
                      if (!fullPhone) return;
                      setLoading('sendOtp');
                      try {
                        const result = await sendOtp(fullPhone);
                        if (result.success) {
                          setOtpSent(true);
                          setOtpExpired(false);
                          setOtpExpiresIn(60);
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
                For demo/testing without SMS, use code <span className="font-mono">123456</span>.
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
          title="3. CIN capture & OCR"
          subtitle="Upload scans or photos of both sides of your CIN. The OCR service will extract fields and compute an OCR score."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FileUpload
              id="cin-front-upload"
              label="CIN document (front)"
              accept="image/*,.pdf"
              description="Upload the front side of your CIN."
              onChange={(file) => setCinFileFront(file)}
            />
            <FileUpload
              id="cin-back-upload"
              label="CIN document (back)"
              accept="image/*,.pdf"
              description="Upload the back side of your CIN."
              onChange={(file) => setCinFileBack(file)}
            />
          </div>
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
                disabled={loading !== null || !(cinFileFront || cinFileBack)}
                onClick={() => {
                  const fileToProcess = cinFileFront || cinFileBack;
                  if (fileToProcess) {
                    handle('ocrExtract', () => ocrExtract(fileToProcess), (d) => {
                      const data = d as Record<string, unknown>;
                      setOcrResult(data);
                      if (identityId) {
                        const first = String((data as { firstName?: string }).firstName ?? '').trim();
                        const last = String((data as { lastName?: string }).lastName ?? '').trim();
                        if (first || last) {
                          updateIdentityOcr(identityId, { firstName: first || undefined, lastName: last || undefined }).catch(() => {});
                        }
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
                onClick={() =>
                  handle(
                    'ocrValidate',
                    () =>
                      ocrValidate({
                        firstName: String((ocrResult as { firstName?: string })?.firstName ?? firstName).trim(),
                        lastName: String((ocrResult as { lastName?: string })?.lastName ?? lastName).trim(),
                        dob: String((ocrResult as { dob?: string })?.dob ?? dob).trim(),
                        cinNumber: String((ocrResult as { cinNumber?: string })?.cinNumber ?? cinNumber).trim(),
                      }),
                    (d) => setOcrValid(d as Record<string, unknown>),
                  )
                }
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
                    <span className="text-slate-500">CIN:</span>{' '}
                    {String((ocrResult as { cinNumber?: string }).cinNumber ?? '—')}
                  </p>
                  <p>
                    <span className="text-slate-500">Confidence:</span>{' '}
                    {(((ocrResult as { ocr_score?: number }).ocr_score ?? 0) as number).toFixed(2)}
                  </p>
                  {Array.isArray((ocrResult as { fraudFlags?: string[] }).fraudFlags) &&
                    (ocrResult as { fraudFlags?: string[] }).fraudFlags!.length > 0 && (
                      <p className="text-xs text-amber-600">
                        Flags: {(ocrResult as { fraudFlags?: string[] }).fraudFlags!.join(', ')}
                      </p>
                    )}
                </div>
              ) : (
                <p className="text-slate-500">No OCR extraction yet.</p>
              )}
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                Validation
              </p>
              <p className="mb-1.5 text-[11px] text-slate-500">
                Checks CIN (8 digits), names, and DOB format. Run OCR extract first so it uses the extracted fields.
              </p>
              {ocrValid ? (
                <p>
                  <span className="text-slate-500">Result:</span>{' '}
                  {(ocrValid as { valid?: boolean }).valid ? 'Valid' : 'Invalid'} ·{' '}
                  <span className="text-slate-500">Quality:</span>{' '}
                  {(((ocrValid as { qualityScore?: number }).qualityScore ?? 0) as number).toFixed(2)}
                </p>
              ) : (
                <p className="text-slate-600">Validation has not been run yet.</p>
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

      {/* Step 4: Selfie + liveness combined (face & anti-spoofing) */}
      {step === 4 && (
        <StepCard
          title="4. Selfie & liveness"
          subtitle="Provide a selfie (upload or camera) and optionally a liveness capture. We extract a face embedding and run a liveness check."
        >
          {/* Selfie: camera only */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-900">Selfie</p>
            <p className="text-xs text-slate-600">Upload a photo of your face or take one with your camera. It should match the person on the CIN.</p>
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
                Face service response
              </p>
              {faceLastAction && (
                <p className="mb-1 text-[10px] text-slate-500" data-testid="face-last-action">
                  Last action: {faceLastAction}
                </p>
              )}
              {(loading === 'faceEmbed' || (faceResult as { pending?: boolean })?.pending) ? (
                <p className="text-slate-600 text-xs">Sending to Face service…</p>
              ) : faceResult && !(faceResult as { pending?: boolean })?.pending ? (
                <div className="space-y-1 text-xs">
                  {(faceResult as { error?: boolean }).error && (
                    <p className="text-amber-700">
                      {(faceResult as { message?: string }).message ?? 'Request failed.'}
                    </p>
                  )}
                  <p>
                    <span className="text-slate-500">Face detected:</span>{' '}
                    {String((faceResult as { face_detected?: boolean }).face_detected ?? '—')}
                  </p>
                  <p>
                    <span className="text-slate-500">Embedding dimension:</span>{' '}
                    {String((faceResult as { embedding_dim?: number }).embedding_dim ?? 0)}
                  </p>
                  <p>
                    <span className="text-slate-500">Model:</span>{' '}
                    {String((faceResult as { model?: string }).model ?? '—')}{' '}
                    {String((faceResult as { version?: string }).version ?? '')}
                  </p>
                </div>
              ) : faceFile ? (
                <p className="text-slate-600 text-xs">
                  Request may have failed. Try capturing again or check the toast for errors.
                </p>
              ) : (
                <p className="text-slate-600 text-xs">No result yet.</p>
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
                  instructions="Record up to 10s. Follow the on-screen movements; the check runs automatically when you stop."
                  onCapture={async (file) => {
                    setLivenessFile(file);
                    await handle('liveness', () => livenessVerify(file), (d) =>
                      setLivenessResult(d as Record<string, unknown>),
                    );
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
                  <p>
                    <span className="text-slate-500">Score:</span>{' '}
                    {(((livenessResult as { liveness_score?: number }).liveness_score ?? 0) as number).toFixed(4)}
                  </p>
                  <p>
                    <span className="text-slate-500">Is live:</span>{' '}
                    {String((livenessResult as { is_live?: boolean }).is_live ?? '—')}
                  </p>
                  {(livenessResult as { metadata?: { source?: string; message?: string } }).metadata && (
                    <p className="text-slate-500">
                      <span className="text-slate-500">Source:</span>{' '}
                      {(livenessResult as { metadata?: { source?: string } }).metadata?.source ?? '—'}.{' '}
                      {(livenessResult as { metadata?: { message?: string } }).metadata?.message ?? ''}
                    </p>
                  )}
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
            <PrimaryButton type="button" onClick={goNext}>
              Continue
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 5 && (
        <StepCard
          title="5. Review & submit"
          subtitle="Review the collected information and run the full evaluation through the Decision Engine."
        >
          <div className="grid gap-4 text-xs text-slate-700 md:grid-cols-2">
            <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Identity
              </p>
              <p>
                <span className="text-slate-500">Name:</span>{' '}
                {ocrResult && ((ocrResult as { firstName?: string }).firstName || (ocrResult as { lastName?: string }).lastName)
                  ? [((ocrResult as { firstName?: string }).firstName ?? ''), ((ocrResult as { lastName?: string }).lastName ?? '')].filter(Boolean).join(' ')
                  : (firstName || lastName) ? `${firstName || ''} ${lastName || ''}`.trim() || '—' : '—'}
              </p>
              <p>
                <span className="text-slate-500">DOB:</span> {dob || '—'}
              </p>
              <p>
                <span className="text-slate-500">CIN:</span> {cinNumber || '—'}
              </p>
            </div>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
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
                    (faceCompareResult as { score?: number })?.score?.toFixed(3) ??
                    (faceResult ? '0.900*' : '—')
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

          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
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
                disabled={loading !== null || !dob || !cinNumber}
                onClick={runFullFlow}
              >
                {loading === 'full' ? 'Running full flow…' : 'Run full flow & open results'}
              </PrimaryButton>
            </div>
              {decisionResult && (
                <div className="mt-2 space-y-1">
                  <p>
                    <span className="text-slate-500">Decision:</span>{' '}
                    {String((decisionResult as { decision?: string }).decision ?? '—')}
                  </p>
                  <p>
                    <span className="text-slate-500">Confidence:</span>{' '}
                    {(((decisionResult as { confidence?: number }).confidence ?? 0) as number).toFixed(3)}
                  </p>
                  {(decisionResult as { rules_version?: string }).rules_version && (
                    <p>
                      <span className="text-slate-500">Rules version:</span>{' '}
                      {String((decisionResult as { rules_version: string }).rules_version)}
                    </p>
                  )}
                </div>
              )}
          </div>

          {/* No password fields here; account is created after phone verification */}

          <div className="mt-4 flex justify-between">
            <SecondaryButton type="button" onClick={goBack}>
              Back
            </SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={loading !== null || !dob || !cinNumber}
              onClick={runFullFlow}
            >
              {loading === 'full' ? 'Running full flow…' : 'Run full flow'}
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {/* Step 6: Result (no password; just decision summary) */}
      {step === 6 && (
        <StepCard
          title="6. Result"
          subtitle="See the decision result for your digital identity verification."
        >
          <div className="space-y-3">
            <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Decision result
              </p>
              {decisionResult ? (
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-800">
                  {JSON.stringify(decisionResult, null, 2)}
                </pre>
              ) : (
                <p className="text-slate-500">
                  No decision result yet. Run the full flow in the previous step to see a decision here.
                </p>
              )}
            </div>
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
              {ocrResult && ((ocrResult as { firstName?: string }).firstName || (ocrResult as { lastName?: string }).lastName)
                ? [((ocrResult as { firstName?: string }).firstName ?? ''), ((ocrResult as { lastName?: string }).lastName ?? '')].filter(Boolean).join(' ')
                : '—'}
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
                    setFaceCompareResult(null);
                    setLivenessResult(null);
                    setDecisionResult(null);
                    setAlert({ type: 'success', msg: 'Mobile ID request cancelled. Identity deleted.' });
                    navigate('/');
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
