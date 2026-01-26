import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../components/Buttons';
import { Toast } from '../components/Toast';
import { login } from '../api';
import { ACCESS_TOKEN_KEY } from '../config';

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const tokens = await login({ email, password });
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
        // Optionally store refresh token in memory or a different key for later use
      }
      setToast({ type: 'success', msg: 'Logged in successfully.' });
      navigate('/verify');
    } catch (err) {
      setToast({ type: 'error', msg: err instanceof Error ? err.message : 'Login failed' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      {toast && (
        <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />
      )}
      <section className="rounded-2xl border border-slate-800 bg-surface-alt/70 p-5 shadow-soft sm:p-6">
        <header className="mb-4 space-y-1">
          <h2 className="text-lg font-semibold text-slate-50">Operator login</h2>
          <p className="text-sm text-slate-400">
            Placeholder screen for future operator / admin login. Do not use real credentials here.
          </p>
        </header>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium text-slate-100">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              placeholder="operator@example.gov"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium text-slate-100">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              placeholder="••••••••"
            />
          </div>
          <PrimaryButton type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </PrimaryButton>
          <p className="text-xs text-slate-500">
            For this sprint, roles are encoded in the JWT by the API Gateway. Operator and admin tokens can be
            used to exercise restricted endpoints.
          </p>
        </form>
      </section>
    </div>
  );
}

