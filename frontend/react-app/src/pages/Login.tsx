import { useState, useRef, FormEvent, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PrimaryButton } from '../components/Buttons';
import { Toast } from '../components/Toast';
import { followUpLogin, sendOtp, officialLogin, login } from '../api';
import { useAuth } from '../contexts/AuthContext';

type LoginMode = 'followup' | 'official' | 'staff';

const MODE_TABS: { id: LoginMode; label: string; short: string }[] = [
  { id: 'followup', label: 'Follow up', short: 'Follow up' },
  { id: 'official', label: 'Official', short: 'Official' },
  { id: 'staff', label: 'Staff', short: 'Staff' },
];

const MODE_COPY: Record<
  LoginMode,
  { title: string; description: string }
> = {
  followup: {
    title: 'Follow up on your request',
    description:
      'Enter your CIN and phone number. We will email a one-time code to the address on your application.',
  },
  official: {
    title: 'Official sign in',
    description: 'Use your Digital Identifier and PIN issued after identity approval.',
  },
  staff: {
    title: 'Staff sign in',
    description: 'For operators, auditors, and platform administrators.',
  },
};

export function Login() {
  const navigate = useNavigate();
  const { isAuthenticated, login: setAuthToken } = useAuth();
  const [cinNumber, setCinNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [mode, setMode] = useState<LoginMode>('followup');
  const [digitalIdentifier, setDigitalIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const justNavigatedToVerify = useRef(false);

  useEffect(() => {
    if (isAuthenticated && !justNavigatedToVerify.current) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const tokens =
        mode === 'followup'
          ? await followUpLogin({ cinNumber, phone, code: otp })
          : mode === 'official'
            ? await officialLogin({ digitalIdentifier, pin })
            : await login({ email: staffEmail, password: staffPassword });
      setAuthToken(tokens.accessToken);
      setToast({
        type: 'success',
        msg:
          mode === 'followup'
            ? 'Verified. Resuming your request.'
            : mode === 'official'
              ? 'Signed in successfully.'
              : 'Signed in. Redirecting…',
      });
      if (mode === 'followup') {
        justNavigatedToVerify.current = true;
        navigate('/verify', { state: { fromFollowUp: true, cinNumber, phone } });
      } else if (mode === 'staff') {
        navigate('/staff');
      } else {
        navigate('/');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { status?: number } })?.response?.status === 401
          ? mode === 'followup'
            ? 'Invalid CIN, phone, or OTP.'
            : mode === 'official'
              ? 'Invalid Digital Identifier or PIN.'
              : 'Invalid email or password.'
          : err instanceof Error
            ? err.message
            : 'Sign in failed';
      setToast({ type: 'error', msg });
    } finally {
      setSubmitting(false);
    }
  };

  const copy = MODE_COPY[mode];

  return (
    <div className="mx-auto w-full max-w-md">
      {toast && (
        <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />
      )}

      <section className="card-panel">
        <header className="mb-6 space-y-2 text-center sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Secure access</p>
          <h2 className="text-xl font-semibold text-navy">{copy.title}</h2>
          <p className="text-sm leading-relaxed text-slate-600">{copy.description}</p>
        </header>

        <div className="segmented-control mb-6" role="tablist" aria-label="Sign in method">
          {MODE_TABS.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={[
                  'segmented-item',
                  active ? 'segmented-item-active' : 'segmented-item-inactive',
                ].join(' ')}
              >
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.short}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="min-h-[220px]">
            {mode === 'followup' ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="cinNumber" className="input-label">
                    CIN number
                  </label>
                  <input
                    id="cinNumber"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={cinNumber}
                    onChange={(e) => setCinNumber(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    className="input-field"
                    placeholder="12345678"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="phone" className="input-label">
                    Phone number
                  </label>
                  <input
                    id="phone"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    className="input-field"
                    placeholder="XXXXXXXX"
                    autoComplete="tel"
                  />
                </div>
                <PrimaryButton
                  type="button"
                  className="w-full"
                  disabled={!phone || submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    setToast(null);
                    try {
                      const res = await sendOtp(phone, undefined, cinNumber);
                      setOtpSent(res.success);
                      setToast({ type: res.success ? 'success' : 'error', msg: res.message });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                  {otpSent ? 'Resend OTP' : 'Send OTP'}
                </PrimaryButton>
                <div className="space-y-1.5">
                  <label htmlFor="otp" className="input-label">
                    One-time code
                  </label>
                  <input
                    id="otp"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="input-field"
                    placeholder="123456"
                    autoComplete="one-time-code"
                  />
                  <p className="text-xs text-slate-500">Code is sent to the email linked to your CIN.</p>
                </div>
              </div>
            ) : mode === 'official' ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="digitalIdentifier" className="input-label">
                    Digital Identifier
                  </label>
                  <input
                    id="digitalIdentifier"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    value={digitalIdentifier}
                    onChange={(e) =>
                      setDigitalIdentifier(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    className="input-field"
                    placeholder="9379192690"
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="pin" className="input-label">
                    PIN
                  </label>
                  <input
                    id="pin"
                    type="password"
                    inputMode="numeric"
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="input-field"
                    placeholder="••••••"
                    autoComplete="current-password"
                  />
                  <p className="text-right text-xs">
                    <Link to="/login/forgot-pin" className="text-brand underline">
                      Forgot PIN or ID?
                    </Link>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="staffEmail" className="input-label">
                    Work email
                  </label>
                  <input
                    id="staffEmail"
                    type="email"
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    className="input-field"
                    placeholder="auditor@ehawiya.tn"
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="staffPassword" className="input-label">
                    Password
                  </label>
                  <input
                    id="staffPassword"
                    type="password"
                    required
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    className="input-field"
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </div>
              </div>
            )}
          </div>

          <PrimaryButton type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Please wait…' : 'Continue'}
          </PrimaryButton>
        </form>
      </section>

      <p className="mt-4 text-center text-xs text-slate-500">
        Protected connection. Never share your PIN or OTP with anyone.
      </p>
    </div>
  );
}
