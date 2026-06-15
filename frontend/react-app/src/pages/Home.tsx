import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import { getIdentityKpis } from '../api';
import { useAccountSummary } from '../hooks/useAccountSummary';

const CITIZEN_STEPS = [
  {
    step: '1',
    title: 'Verify your identity',
    text: 'Upload your ID, take a selfie, and complete a short liveness check.',
  },
  {
    step: '2',
    title: 'Receive your digital ID',
    text: 'After approval, get your Digital Identifier and PIN for official sign-in.',
  },
  {
    step: '3',
    title: 'Access services online',
    text: 'Use one secure identity across government portals and trusted providers.',
  },
] as const;

export function Home() {
  const { hasRole, user, isAuthenticated } = useAuth();
  const isStaff = hasRole(['admin', 'operator', 'auditor', 'logger']);
  const canVerify = !isStaff;
  const isAdmin = hasRole('admin');
  const { summary } = useAccountSummary(isAuthenticated && canVerify);
  const showVerificationCta = canVerify && !summary?.blocksVerification;
  const [kpis, setKpis] = useState<{
    windowDays: number;
    totals: { all: number; activeQueue: number };
    riskSummary: { legit: number; suspicious: number; pending: number; rejected: number; needsReview: number };
    averages: { ocr: number | null; face: number | null; liveness: number | null };
    recent: { createdLastWindow: number; reviewedLastWindow: number };
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    if (!(isAuthenticated && isStaff)) return;
    getIdentityKpis(7)
      .then((data) => {
        if (mounted) setKpis(data);
      })
      .catch(() => {
        if (mounted) setKpis(null);
      });
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, isStaff]);

  const pct = (v: number | null) => (typeof v === 'number' ? `${Math.round(v * 100)}%` : '—');

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
        <div
          className="absolute inset-0 bg-gradient-to-br from-brand/5 via-transparent to-accent/5"
          aria-hidden
        />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.4fr_1fr] lg:gap-10 lg:p-10">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-semibold text-brand">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />
              Republic of Tunisia · Digital identity
            </div>
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-navy sm:text-4xl">
              {isAuthenticated && isStaff
                ? 'Staff workspace'
                : 'One secure identity for all your public services'}
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              {isAuthenticated && isStaff
                ? 'Monitor verification queues, review cases, and keep the platform compliant and secure.'
                : 'e-Hawiya lets you prove who you are online—once—and reuse that trust when accessing government portals and certified service providers.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {showVerificationCta && (
                <Link to="/verify" className="no-underline hover:no-underline">
                  <PrimaryButton>Start identity verification</PrimaryButton>
                </Link>
              )}
              {isAuthenticated && canVerify && summary?.blocksVerification && (
                <Link to="/results" className="no-underline hover:no-underline">
                  <PrimaryButton>View my verification</PrimaryButton>
                </Link>
              )}
              {isAuthenticated && canVerify && (
                <Link to="/account" className="no-underline hover:no-underline">
                  <SecondaryButton>Account settings</SecondaryButton>
                </Link>
              )}
              {isAuthenticated && canVerify && !summary?.blocksVerification && (
                <Link to="/results" className="no-underline hover:no-underline">
                  <SecondaryButton>View my verification</SecondaryButton>
                </Link>
              )}
              {isAdmin && (
                <Link to="/users" className="no-underline hover:no-underline">
                  <SecondaryButton>Manage users</SecondaryButton>
                </Link>
              )}
              {isAuthenticated && isStaff && (
                <Link to="/staff" className="no-underline hover:no-underline">
                  <SecondaryButton>Open staff dashboard</SecondaryButton>
                </Link>
              )}
            </div>
          </div>

          <aside className="flex flex-col justify-center gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-5">
            <h3 className="text-sm font-semibold text-navy">Why e-Hawiya?</h3>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                  ✓
                </span>
                Government-grade document, face, and liveness checks
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                  ✓
                </span>
                Single sign-on for authorized online services
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                  ✓
                </span>
                Encrypted processing and audit trail for operators
              </li>
            </ul>
            {!isAuthenticated && (
              <p className="border-t border-slate-200 pt-3 text-xs text-slate-500">
                Already started a request?{' '}
                <Link to="/login" className="font-medium text-brand">
                  Sign in to continue
                </Link>
              </p>
            )}
          </aside>
        </div>
      </section>

      {/* Staff KPIs & quick links */}
      {isAuthenticated && isStaff && (
        <section className="space-y-6">
          {user && (
            <div className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-xs font-semibold text-white">
                {user.email?.charAt(0).toUpperCase() ?? 'U'}
              </div>
              <div>
                <p className="font-medium text-slate-900">{user.email}</p>
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {user.roles?.join(' · ') || 'user'}
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {(hasRole('operator') || hasRole('admin')) && (
              <Link
                to="/staff/operator"
                className="card-panel block transition hover:border-brand/30 hover:shadow-soft no-underline hover:no-underline"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">Operator</p>
                <p className="mt-2 text-lg font-semibold text-navy">Review queue</p>
                <p className="mt-1 text-sm text-slate-600">Approve or reject cases flagged for manual review.</p>
              </Link>
            )}
            {(hasRole('auditor') || hasRole('logger') || hasRole('admin')) && (
              <Link
                to="/staff/audit"
                className="card-panel block transition hover:border-brand/30 hover:shadow-soft no-underline hover:no-underline"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">Audit</p>
                <p className="mt-2 text-lg font-semibold text-navy">Compliance logs</p>
                <p className="mt-1 text-sm text-slate-600">Trace access and operations across the platform.</p>
              </Link>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="card-panel">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total cases</p>
              <p className="mt-2 text-3xl font-semibold text-navy">{kpis?.totals.all ?? '—'}</p>
            </div>
            <div className="card-panel">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active queue</p>
              <p className="mt-2 text-3xl font-semibold text-amber-700">{kpis?.totals.activeQueue ?? '—'}</p>
              <p className="mt-1 text-xs text-slate-500">Pending + manual review</p>
            </div>
            <div className="card-panel">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Legit approvals</p>
              <p className="mt-2 text-3xl font-semibold text-emerald-700">{kpis?.riskSummary.legit ?? '—'}</p>
            </div>
            <div className="card-panel">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">In review</p>
              <p className="mt-2 text-3xl font-semibold text-amber-700">{kpis?.riskSummary.suspicious ?? '—'}</p>
            </div>
            <div className="card-panel">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Rejected</p>
              <p className="mt-2 text-3xl font-semibold text-rose-700">{kpis?.riskSummary.rejected ?? '—'}</p>
            </div>
            <div className="card-panel sm:col-span-2 lg:col-span-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last 7 days</p>
              <p className="mt-2 text-sm font-medium text-slate-800">
                New: {kpis?.recent.createdLastWindow ?? '—'} · Reviewed:{' '}
                {kpis?.recent.reviewedLastWindow ?? '—'}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Avg. OCR {pct(kpis?.averages.ocr ?? null)} · Face {pct(kpis?.averages.face ?? null)} ·
                Liveness {pct(kpis?.averages.liveness ?? null)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* How it works — citizens */}
      {canVerify && (
        <section className="space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-xl font-semibold text-navy">How it works</h3>
              <p className="mt-1 text-sm text-slate-600">Three simple steps to your digital identity</p>
            </div>
            <div className="h-px flex-1 bg-gradient-to-r from-brand/40 to-transparent sm:ml-8" aria-hidden />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {CITIZEN_STEPS.map((item) => (
              <article key={item.step} className="card-panel">
                <span className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
                  {item.step}
                </span>
                <h4 className="text-base font-semibold text-navy">{item.title}</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Benefits */}
      <section className="space-y-6">
        <h3 className="text-xl font-semibold text-navy">Benefits of digital identity on mobile</h3>
        <div className="grid gap-4 md:grid-cols-3">
          <article className="card-panel border-l-4 border-l-brand">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">Unified identity</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              One access method for government portals and online services—providers can verify you
              instantly without repeated paperwork.
            </p>
          </article>
          <article className="card-panel border-l-4 border-l-accent">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Secure & protected</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Your identity is bound to your device and phone. Each sign-in requires your identifier,
              PIN, and a one-time verification code.
            </p>
          </article>
          <article className="card-panel border-l-4 border-l-navy">
            <p className="text-xs font-semibold uppercase tracking-wide text-navy">Trusted transactions</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Electronically sign documents with your authentication certificate—ensuring integrity in
              every digital interaction.
            </p>
          </article>
        </div>
      </section>

      {/* Trust strip */}
      <section className="rounded-xl bg-navy px-6 py-8 text-slate-100 sm:px-8">
        <div className="grid gap-6 md:grid-cols-2 md:items-center">
          <div>
            <h3 className="text-lg font-semibold text-white">Secure access for operators</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Authorized staff review verifications, manage risk, and maintain audit logs. Citizens never
              see internal queues—only their own results.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            {!isAuthenticated ? (
              <Link to="/login" className="no-underline hover:no-underline">
                <SecondaryButton className="border-white/30 bg-white/10 text-white hover:bg-white hover:text-navy">
                  Staff sign in
                </SecondaryButton>
              </Link>
            ) : (
              <p className="text-sm text-slate-300">
                Signed in as <span className="font-medium text-white">{user?.email}</span>
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
