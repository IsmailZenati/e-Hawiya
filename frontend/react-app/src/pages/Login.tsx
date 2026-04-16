import { useState, useRef, FormEvent, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../components/Buttons';
import { Toast } from '../components/Toast';
import { followUpLogin, sendOtp, officialLogin, login } from '../api';
import { useAuth } from '../contexts/AuthContext';

export function Login() {
  const navigate = useNavigate();
  const { isAuthenticated, login: setAuthToken } = useAuth();
  const [cinNumber, setCinNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [mode, setMode] = useState<'followup' | 'official' | 'staff'>('followup');
  const [digitalIdentifier, setDigitalIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const justNavigatedToVerify = useRef(false);

  // Redirect if already authenticated (except when we just sent user to /verify via follow-up login)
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
              ? 'Logged in.'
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
            ? 'Invalid CIN / phone / OTP.'
            : mode === 'official'
              ? 'Invalid Digital Identifier / PIN.'
              : 'Invalid email or password.'
          : err instanceof Error
            ? err.message
            : 'Login failed';
      setToast({ type: 'error', msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      {toast && (
        <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />
      )}
      <section className="rounded-2xl border border-navy/10 bg-white p-5 shadow-soft sm:p-6">
        <header className="mb-4 space-y-1">
          <h2 className="text-lg font-semibold text-navy">
            {mode === 'followup'
              ? 'Follow up on a digital identity request'
              : mode === 'official'
                ? 'Official login'
                : 'Staff login'}
          </h2>
          <p className="text-sm text-slate-600">
            {mode === 'followup'
              ? 'Enter your CIN and phone number. We will send you an OTP (mocked as 123456) to resume your request.'
              : mode === 'official'
                ? 'Enter your Digital Identifier and PIN.'
                : 'For operators, auditors, and administrators.'}
          </p>
        </header>
        <div className="mb-4 flex gap-2">
          <button
            type="button"
            onClick={() => setMode('followup')}
            className={[
              'flex-1 rounded-full border px-3 py-2 text-sm font-semibold',
              mode === 'followup'
                ? 'border-navy bg-navy text-white'
                : 'border-slate-300 bg-white text-slate-900',
            ].join(' ')}
          >
            Follow up
          </button>
          <button
            type="button"
            onClick={() => setMode('official')}
            className={[
              'flex-1 rounded-full border px-3 py-2 text-sm font-semibold',
              mode === 'official'
                ? 'border-navy bg-navy text-white'
                : 'border-slate-300 bg-white text-slate-900',
            ].join(' ')}
          >
            Official login
          </button>
          <button
            type="button"
            onClick={() => setMode('staff')}
            className={[
              'flex-1 rounded-full border px-3 py-2 text-sm font-semibold',
              mode === 'staff'
                ? 'border-navy bg-navy text-white'
                : 'border-slate-300 bg-white text-slate-900',
            ].join(' ')}
          >
            Staff
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'followup' ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="cinNumber" className="text-sm font-medium text-slate-900">CIN number</label>
                <input
                  id="cinNumber"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={cinNumber}
                  onChange={(e) => setCinNumber(e.target.value.replace(/\\D/g, '').slice(0, 8))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="12345678"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="phone" className="text-sm font-medium text-slate-900">Phone number</label>
                <input
                  id="phone"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\\D/g, ''))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="XXXXXXXX"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <PrimaryButton
                  type="button"
                  className="flex-1"
                  disabled={!phone || submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    setToast(null);
                    try {
                      const res = await sendOtp(phone);
                      setOtpSent(res.success);
                      setToast({ type: res.success ? 'success' : 'error', msg: res.message });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                  {otpSent ? 'Resend OTP' : 'Send OTP'}
                </PrimaryButton>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="otp" className="text-sm font-medium text-slate-900">OTP</label>
                <input
                  id="otp"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\\D/g, '').slice(0, 6))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="123456"
                />
                <p className="text-xs text-slate-500">Mock OTP is always 123456.</p>
              </div>
            </>
          ) : mode === 'official' ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="digitalIdentifier" className="text-sm font-medium text-slate-900">
                  Digital Identifier
                </label>
                <input
                  id="digitalIdentifier"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={digitalIdentifier}
                  onChange={(e) => setDigitalIdentifier(e.target.value.replace(/\\D/g, '').slice(0, 10))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="9379192690"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pin" className="text-sm font-medium text-slate-900">PIN</label>
                <input
                  id="pin"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\\D/g, '').slice(0, 6))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="******"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="staffEmail" className="text-sm font-medium text-slate-900">
                  Email
                </label>
                <input
                  id="staffEmail"
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="auditor@ehawiya.tn"
                  autoComplete="username"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="staffPassword" className="text-sm font-medium text-slate-900">
                  Password
                </label>
                <input
                  id="staffPassword"
                  type="password"
                  required
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
            </>
          )}
          <PrimaryButton type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Working…' : 'Continue'}
          </PrimaryButton>
        </form>
      </section>
    </div>
  );
}

