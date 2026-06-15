import { FormEvent, useEffect, useState } from 'react';
import { PrimaryButton } from '../components/Buttons';
import { Toast } from '../components/Toast';
import { changeOfficialPin, getAuthProfile, getErrorMessage, requestPinChangeOtp } from '../api';

export function ChangePinPanel() {
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getAuthProfile>> | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    getAuthProfile()
      .then((data) => {
        if (mounted) setProfile(data);
      })
      .catch(() => {
        if (mounted) setProfile(null);
      })
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loadingProfile) {
    return null;
  }

  if (!profile?.hasOfficialPin || !profile.applicantEmail) {
    return null;
  }

  const handleRequestOtp = async () => {
    setSubmitting(true);
    setToast(null);
    try {
      const res = await requestPinChangeOtp();
      setOtpSent(res.success);
      setToast({ type: res.success ? 'success' : 'error', msg: res.message });
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPin !== confirmPin) {
      setToast({ type: 'error', msg: 'New PIN and confirmation do not match.' });
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      setToast({ type: 'error', msg: 'PIN must be exactly 6 digits.' });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const res = await changeOfficialPin({ code, newPin });
      setToast({ type: 'success', msg: res.message });
      setCode('');
      setNewPin('');
      setConfirmPin('');
      setOtpSent(false);
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const wrapperClass = 'rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card';

  return (
    <section className={wrapperClass}>
      {toast && (
        <div className="mb-4">
          <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />
        </div>
      )}
      <h3 className="text-lg font-semibold text-navy">Change official PIN</h3>
      <p className="mt-1 text-sm text-slate-600">
        We will send a one-time code to{' '}
        <span className="font-medium text-slate-800">{profile.applicantEmail}</span> to confirm the
        change.
      </p>
      {profile.digitalIdentifier && (
        <p className="mt-2 text-xs text-slate-500">
          Digital Identifier:{' '}
          <span className="font-mono text-slate-700">{profile.digitalIdentifier}</span>
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <PrimaryButton type="button" className="w-full sm:w-auto" disabled={submitting} onClick={handleRequestOtp}>
          {otpSent ? 'Resend verification code' : 'Send verification code'}
        </PrimaryButton>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="pin-change-code" className="input-label">
              Verification code
            </label>
            <input
              id="pin-change-code"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="input-field"
              placeholder="123456"
              autoComplete="one-time-code"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pin-change-new" className="input-label">
              New PIN
            </label>
            <input
              id="pin-change-new"
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="input-field"
              placeholder="••••••"
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pin-change-confirm" className="input-label">
              Confirm new PIN
            </label>
            <input
              id="pin-change-confirm"
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="input-field"
              placeholder="••••••"
              autoComplete="new-password"
            />
          </div>
        </div>

        <PrimaryButton type="submit" className="w-full sm:w-auto" disabled={submitting || !code || !newPin}>
          {submitting ? 'Updating…' : 'Update PIN'}
        </PrimaryButton>
      </form>
    </section>
  );
}
