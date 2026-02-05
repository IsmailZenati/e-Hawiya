import { useCallback, useEffect, useState } from 'react';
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
  register,
  sendOtp,
  verifyOtp,
} from '../api';
import { Toast } from '../components/Toast';
import { Stepper } from '../components/Stepper';
import { StepCard } from '../components/StepCard';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { FileUpload } from '../components/FileUpload';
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

export function IdentityVerification() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [loading, setLoading] = useState<string | null>(null);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [step, setStep] = useState(0); // 0..6

  // Identity + contact
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [cinNumber, setCinNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [mobileOperator, setMobileOperator] = useState('');
  const [cinFile, setCinFile] = useState<File | null>(null);
  const [identityId, setIdentityId] = useState<string | null>(null);

  // OTP (stubbed)
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  // Registry pre-check (stub)
  const [registryStatus, setRegistryStatus] = useState<'idle' | 'success' | 'failed'>('idle');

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

  // Account creation after AUTO_APPROVED
  const [accountPassword, setAccountPassword] = useState('');
  const [accountPasswordConfirm, setAccountPasswordConfirm] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);

  const isAutoApproved =
    (decisionResult as { decision?: string } | null)?.decision === 'AUTO_APPROVED';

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
        idRes = (await createIdentity({
          firstName,
          lastName,
          dob,
          cinNumber,
          email,
          phone,
          mobileOperator,
        })) as Record<string, unknown>;
        id = (idRes._id ?? idRes.id) as string;
        setIdentityId(id);
      }

      let ocr_score = 0.85;
      let face_score = 0.85;
      let liveness_score = 0.85;

      if (cinFile) {
        const o = (await ocrExtract(cinFile)) as Record<string, unknown>;
        lastOcr = o;
        setOcrResult(o);
        ocr_score = Number((o as { ocr_score?: number }).ocr_score) || 0.85;

        // Validate using extracted fields (fallback to form fields)
        const v = (await ocrValidate({
          firstName: String((o as { firstName?: unknown }).firstName ?? firstName),
          lastName: String((o as { lastName?: unknown }).lastName ?? lastName),
          dob: String((o as { dob?: unknown }).dob ?? dob),
          cinNumber: String((o as { cinNumber?: unknown }).cinNumber ?? cinNumber),
        })) as Record<string, unknown>;
        lastOcrValid = v;
        setOcrValid(v);
      }
      if (faceFile) {
        const f = (await faceEmbed(faceFile)) as Record<string, unknown>;
        lastFace = f;
        setFaceResult(f);
        setFaceEmbedding(((f as { embedding?: number[] }).embedding as number[] | undefined) ?? null);
        face_score = (f as { face_detected?: boolean }).face_detected ? 0.9 : 0.3;
      }
      if (livenessFile) {
        const l = (await livenessVerify(livenessFile)) as Record<string, unknown>;
        lastLiv = l;
        setLivenessResult(l);
        liveness_score =
          Number((l as { liveness_score?: number }).liveness_score) ?? 0.85;
      }

      const dec = (await decisionEvaluate({
        ocr_score,
        face_score,
        liveness_score,
      })) as Record<string, unknown>;
      setDecisionResult(dec);
      setAlert({ type: 'success', msg: 'Full flow completed.' });
      const state = {
        identityId: id,
        identity: idRes,
        ocrResult: lastOcr,
        ocrValid: lastOcrValid,
        faceResult: lastFace,
        faceEmbedding: (lastFace as { embedding?: number[] } | null)?.embedding ?? null,
        livenessResult: lastLiv,
        decisionResult: dec,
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
      const dobValid = /^\d{4}-\d{2}-\d{2}$/.test(dob);
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      return Boolean(
        firstName &&
          lastName &&
          cinValid &&
          dobValid &&
          emailValid &&
          phone &&
          mobileOperator,
      );
    }
    if (idx === 1) {
      return otpVerified;
    }
    if (idx === 2) {
      return registryStatus === 'success';
    }
    return true;
  };

  const goNext = () => {
    if (step < 6 && canGoNextFromStep(step)) {
      setStep(step + 1);
    }
  };

  const goBack = () => {
    if (step > 0) setStep(step - 1);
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
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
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

  const handleSendOtp = async () => {
    if (!phone || !mobileOperator) {
      setAlert({
        type: 'error',
        msg: 'Please provide phone number and operator before requesting OTP.',
      });
      return;
    }
    setLoading('sendOtp');
    try {
      const result = await sendOtp(phone);
      if (result.success) {
        setOtpSent(true);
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
    setLoading('verifyOtp');
    try {
      const result = await verifyOtp(phone, otp);
      if (result.success) {
        setOtpVerified(true);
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

  const handleRegistryCheck = () => {
    // Stubbed registry pre-check
    setRegistryStatus('success');
    setAlert({
      type: 'success',
      msg: 'Registry pre-check passed (stub). In production this would call a national registry.',
    });
  };

  const validatePasswordPolicy = (pwd: string): string | null => {
    if (pwd.length < 10) return 'Password must be at least 10 characters long.';
    if (!/[A-Z]/.test(pwd)) return 'Password must contain at least one uppercase letter.';
    if (!/[a-z]/.test(pwd)) return 'Password must contain at least one lowercase letter.';
    if (!/[0-9]/.test(pwd)) return 'Password must contain at least one number.';
    return null;
  };

  const handleCreateAccount = async () => {
    setAccountError(null);
    if (!email) {
      setAccountError('Email is required.');
      return;
    }
    const policyError = validatePasswordPolicy(accountPassword);
    if (policyError) {
      setAccountError(policyError);
      return;
    }
    if (accountPassword !== accountPasswordConfirm) {
      setAccountError('Passwords do not match.');
      return;
    }
    setLoading('createAccount');
    try {
      const googleToken = window.__googleToken;
      await register({
        email,
        password: accountPassword,
        ...(googleToken && { googleToken }),
      });
      setAlert({
        type: 'success',
        msg: 'Account created successfully. You can now log in with your email and password.',
      });
    } catch (e) {
      setAccountError(getErrorMessage(e));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-4">
      {alert && (
        <Toast type={alert.type} message={alert.msg} onClose={clearAlert} />
      )}

      <Stepper
        currentIndex={step}
        steps={[
          { id: 'identity', label: 'Identity & contact' },
          { id: 'otp', label: 'Phone verification' },
          { id: 'registry', label: 'Registry check' },
          { id: 'cin', label: 'CIN capture & OCR' },
          { id: 'selfie', label: 'Selfie & face' },
          { id: 'liveness', label: 'Liveness' },
          { id: 'result', label: 'Result & account' },
        ]}
      />

      {step === 0 && (
        <StepCard
          title="1. Identity & contact information"
          subtitle="Enter basic identity and contact details. CIN must be exactly 8 digits."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="firstName">
                First name
              </label>
              <input
                id="firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="John"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="lastName">
                Last name
              </label>
              <input
                id="lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Doe"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="dob">
                Date of birth
              </label>
              <input
                id="dob"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                placeholder="1990-01-15"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
              <p className="text-xs text-slate-500">Format: YYYY-MM-DD</p>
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
          <div className="grid gap-4 sm:grid-cols-2 mt-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="phone">
                Mobile phone
              </label>
              <input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+216 XX XXX XXX"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-900" htmlFor="operator">
                Mobile operator
              </label>
              <select
                id="operator"
                value={mobileOperator}
                onChange={(e) => setMobileOperator(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <option value="">Select operator</option>
                <option value="ooredoo">Ooredoo</option>
                <option value="orange">Orange</option>
                <option value="tt">Tunisie Telecom</option>
                <option value="other">Other</option>
              </select>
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
              onClick={() =>
                handle(
                  'identity',
                  () =>
                    createIdentity({
                      firstName,
                      lastName,
                      dob,
                      cinNumber,
                      email,
                      phone,
                      mobileOperator,
                    }),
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
          title="2. Phone verification"
          subtitle="Verify your mobile phone number with a one-time code (OTP). This is stubbed for demo purposes."
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-sm text-slate-700">
                An OTP will be sent to <span className="font-medium">{phone || 'your phone number'}</span>.
              </p>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpSent || loading === 'sendOtp'}
                >
                  {loading === 'sendOtp' ? 'Sending…' : otpSent ? 'OTP sent' : 'Send OTP'}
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
                Demo mode: any 4–6 digit code will be accepted after you click Verify.
              </p>
            </div>
            <div className="flex justify-between pt-2">
              <SecondaryButton type="button" onClick={goBack}>
                Back
              </SecondaryButton>
              <PrimaryButton
                type="button"
                onClick={handleVerifyOtp}
                disabled={!otpSent || loading === 'verifyOtp'}
              >
                {loading === 'verifyOtp'
                  ? 'Verifying…'
                  : otpVerified
                    ? 'Phone verified'
                    : 'Verify OTP'}
              </PrimaryButton>
            </div>
          </div>
        </StepCard>
      )}

      {step === 2 && (
        <StepCard
          title="3. Registry pre-verification (stub)"
          subtitle="We simulate a backend check against a civil registry using your CIN and date of birth."
        >
          <div className="space-y-2 text-sm text-slate-700">
            <p>
              In a real deployment, this step would call a government registry to confirm that your CIN and
              date of birth match an existing record.
            </p>
            <p className="text-xs text-slate-500">
              For this demo, clicking the button below will always mark the registry check as successful.
            </p>
          </div>
          <div className="mt-4 flex justify-between">
            <SecondaryButton type="button" onClick={goBack}>
              Back
            </SecondaryButton>
            <PrimaryButton type="button" onClick={handleRegistryCheck}>
              {registryStatus === 'success' ? 'Registry check passed' : 'Run registry check (stub)'}
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 3 && (
        <StepCard
          title="4. CIN capture & OCR"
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
          <div className="mt-3 grid gap-3 text-xs text-slate-700 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                OCR result
              </p>
              {ocrResult ? (
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-800">
                  {JSON.stringify(ocrResult, null, 2)}
                </pre>
              ) : (
                <p className="text-slate-500">No OCR extraction yet.</p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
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
          <div className="grid gap-4 text-xs text-slate-700 md:grid-cols-2">
            <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Identity
              </p>
              <p>
                <span className="text-slate-500">Name:</span> {firstName || '—'} {lastName || ''}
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
            <PrimaryButton
              type="button"
              disabled={loading !== null || !firstName || !lastName || !dob || !cinNumber}
              onClick={runFullFlow}
            >
              {loading === 'full' ? 'Running full flow…' : 'Run full flow'}
            </PrimaryButton>
          </div>
        </StepCard>
      )}

      {step === 5 && (
        <StepCard
          title="6. Processing"
          subtitle="Your identity verification is being processed. This is a visual step; processing already ran in the previous step."
        >
          <p className="text-sm text-slate-700">
            The decision engine has combined OCR, face match, and liveness signals to determine whether your
            identity can be auto-approved, rejected, or sent to manual review.
          </p>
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

      {step === 6 && (
        <StepCard
          title="7. Result & account"
          subtitle="See the decision result. If auto-approved and you are not logged in, you can now create your e-Hawiya password."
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

            {!isAuthenticated && isAutoApproved && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-slate-800">
                <p className="font-semibold text-emerald-800">
                  Your identity was auto-approved. Create your e-Hawiya password to finalize your account.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-900" htmlFor="accountPassword">
                      Password
                    </label>
                    <input
                      id="accountPassword"
                      type="password"
                      value={accountPassword}
                      onChange={(e) => setAccountPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      placeholder="Choose a secure password"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-900" htmlFor="accountPasswordConfirm">
                      Confirm password
                    </label>
                    <input
                      id="accountPasswordConfirm"
                      type="password"
                      value={accountPasswordConfirm}
                      onChange={(e) => setAccountPasswordConfirm(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      placeholder="Repeat password"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  Password policy: at least 10 characters, including 1 uppercase letter, 1 lowercase letter, and
                  1 number.
                </p>
                {accountError && (
                  <p className="text-xs text-red-600">
                    {accountError}
                  </p>
                )}
                <PrimaryButton
                  type="button"
                  className="mt-1"
                  disabled={loading === 'createAccount'}
                  onClick={handleCreateAccount}
                >
                  {loading === 'createAccount' ? 'Creating account…' : 'Create account'}
                </PrimaryButton>
              </div>
            )}

            {!isAutoApproved && decisionResult && (
              <p className="text-sm text-slate-700">
                Your identity was not auto-approved. It may require manual review or has been rejected based on
                the configured thresholds.
              </p>
            )}
          </div>
        </StepCard>
      )}
    </div>
  );
}
