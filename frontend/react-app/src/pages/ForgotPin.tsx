import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { PrimaryButton } from '../components/Buttons';
import { Toast } from '../components/Toast';
import { forgotOfficialPin, getErrorMessage } from '../api';

export function ForgotPin() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const res = await forgotOfficialPin(email);
      setSubmitted(true);
      setToast({ type: 'success', msg: res.message });
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <section className="card-panel">
        <header className="mb-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Official sign-in</p>
          <h2 className="text-xl font-semibold text-navy">Forgot your PIN or Digital Identifier?</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Enter the email address linked to your approved Mobile ID request. If we find a match, we
            will email your Digital Identifier and a new official PIN.
          </p>
        </header>

        {submitted ? (
          <div className="space-y-4 text-sm text-slate-700">
            <p>
              Check your inbox (and spam folder) for an email from e-Hawiya. The message includes your
              Digital Identifier and a new PIN.
            </p>
            <Link to="/login" className="inline-block text-brand underline">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="input-label">
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <PrimaryButton type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Sending…' : 'Email my ID and PIN'}
            </PrimaryButton>
            <p className="text-center text-xs text-slate-500">
              <Link to="/login" className="underline">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
