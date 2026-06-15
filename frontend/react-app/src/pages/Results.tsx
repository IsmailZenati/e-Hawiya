import { useEffect, useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { useAuth } from '../contexts/AuthContext';
import { useAccountSummary } from '../hooks/useAccountSummary';
import {
  blocksVerification,
  isApprovedStatus,
  statusLabel,
  statusTone,
} from '../lib/citizenIdentity';

type State = {
  identityId?: string;
  identity?: Record<string, unknown>;
  decisionResult?: Record<string, unknown> | null;
  digitalIdentifier?: string | null;
  credentialsEmailed?: boolean;
};

const LAST_RUN_KEY = 'ehawiya:lastRun';

const HERO_STYLES = {
  success: {
    ring: 'border-emerald-200',
    bg: 'bg-gradient-to-br from-emerald-50 via-white to-white',
    icon: 'bg-emerald-100 text-emerald-700',
    title: 'text-emerald-950',
  },
  warning: {
    ring: 'border-amber-200',
    bg: 'bg-gradient-to-br from-amber-50 via-white to-white',
    icon: 'bg-amber-100 text-amber-800',
    title: 'text-amber-950',
  },
  danger: {
    ring: 'border-rose-200',
    bg: 'bg-gradient-to-br from-rose-50 via-white to-white',
    icon: 'bg-rose-100 text-rose-800',
    title: 'text-rose-950',
  },
  neutral: {
    ring: 'border-slate-200',
    bg: 'bg-gradient-to-br from-slate-50 via-white to-white',
    icon: 'bg-slate-100 text-slate-700',
    title: 'text-navy',
  },
} as const;

function StatusIcon({ tone }: { tone: keyof typeof HERO_STYLES }) {
  const cls = HERO_STYLES[tone].icon;
  if (tone === 'success') {
    return (
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${cls}`} aria-hidden>
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </span>
    );
  }
  if (tone === 'warning') {
    return (
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${cls}`} aria-hidden>
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </span>
    );
  }
  return (
    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${cls}`} aria-hidden>
      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
    </span>
  );
}

export function Results() {
  const locState = useLocation().state as State | null;
  const { isAuthenticated } = useAuth();
  const { summary } = useAccountSummary(isAuthenticated);

  const stored = useMemo<State | null>(() => {
    try {
      const raw = localStorage.getItem(LAST_RUN_KEY);
      return raw ? (JSON.parse(raw) as State) : null;
    } catch {
      return null;
    }
  }, []);

  const s = locState ?? stored;

  useEffect(() => {
    if (locState) {
      try {
        localStorage.setItem(LAST_RUN_KEY, JSON.stringify(locState));
      } catch {
        // ignore
      }
    }
  }, [locState]);

  if (!s && !summary?.hasIdentity) {
    return (
      <div className="mx-auto max-w-lg">
        <section className="card-panel text-center">
          <h2 className="text-xl font-semibold text-navy">No verification yet</h2>
          <p className="mt-2 text-sm text-slate-600">
            Complete identity verification to see your application status here.
          </p>
          <Link to="/verify" className="mt-5 inline-block no-underline hover:no-underline">
            <PrimaryButton type="button">Start verification</PrimaryButton>
          </Link>
        </section>
      </div>
    );
  }

  const identity = (s?.identity ?? summary?.identity ?? {}) as Record<string, unknown>;
  const dec = s?.decisionResult;
  const engineDecision =
    dec && typeof (dec as { decision?: string }).decision === 'string'
      ? (dec as { decision: string }).decision
      : null;
  const status = String(
    summary?.identityStatus ?? (identity.status as string | undefined) ?? '',
  );
  const approved =
    isApprovedStatus(status) || engineDecision === 'AUTO_APPROVED' || status === 'AUTO_APPROVED';
  const underReview = status === 'MANUAL_REVIEW' || engineDecision === 'MANUAL_REVIEW';
  const tone = approved ? 'success' : underReview ? 'warning' : statusTone(status);
  const hero = HERO_STYLES[tone];
  const digitalId = s?.digitalIdentifier ?? summary?.digitalIdentifier ?? null;
  const showVerifyCta = !blocksVerification(status) && !summary?.blocksVerification;

  const heroTitle = approved
    ? 'Identity verified'
    : underReview
      ? 'Under manual review'
      : status.includes('REJECT')
        ? 'Application not approved'
        : 'Verification in progress';

  const heroBody = approved
    ? 'Your Mobile ID request was approved. Official credentials were sent to your email.'
    : underReview
      ? 'Our team is reviewing your application. You will be notified by email when a decision is made.'
      : status.includes('REJECT')
        ? 'Your request was not approved. Check your email for details or contact support.'
        : 'Continue your verification to submit your application for review.';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className={`overflow-hidden rounded-2xl border shadow-card ${hero.ring} ${hero.bg}`}>
        <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            <StatusIcon tone={tone} />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Verification status
              </p>
              <h1 className={`text-2xl font-semibold tracking-tight ${hero.title}`}>{heroTitle}</h1>
              <p className="text-sm leading-relaxed text-slate-600">{heroBody}</p>
              {status && (
                <span className="inline-flex rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-medium text-slate-700">
                  {statusLabel(status)}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="card-panel">
        <h2 className="text-base font-semibold text-navy">Application details</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Full name</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {[identity.firstName, identity.lastName].filter(Boolean).join(' ') || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Date of birth</dt>
            <dd className="mt-1 text-sm text-slate-900">
              {identity.dob ? String(identity.dob).split('T')[0] : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">CIN</dt>
            <dd className="mt-1 font-mono text-sm text-slate-900">
              {String(identity.cinNumber ?? summary?.cinNumber ?? '—')}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</dt>
            <dd className="mt-1 text-sm text-slate-900 break-all">
              {String(identity.email ?? summary?.applicantEmail ?? '—')}
            </dd>
          </div>
        </dl>
      </section>

      {digitalId && (
        <section className="card-panel border-brand/20 bg-brand/[0.02]">
          <h2 className="text-base font-semibold text-navy">Official sign-in</h2>
          <p className="mt-1 text-sm text-slate-600">
            Use these credentials on the <strong>Official</strong> tab at sign-in.
          </p>
          <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Digital Identifier
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tracking-wide text-navy">{digitalId}</p>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            {approved || s?.credentialsEmailed
              ? 'Your Digital Identifier and PIN were sent to your email. Use Forgot PIN or ID on the sign-in page if needed.'
              : 'Your PIN will be emailed when your request is approved.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/login" className="no-underline hover:no-underline">
              <PrimaryButton type="button">Go to sign in</PrimaryButton>
            </Link>
            {isAuthenticated && (
              <Link to="/account" className="no-underline hover:no-underline">
                <SecondaryButton type="button">Account settings</SecondaryButton>
              </Link>
            )}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <Link to="/" className="text-sm text-slate-600 underline">
          Back to home
        </Link>
        {showVerifyCta && (
          <Link to="/verify" className="no-underline hover:no-underline">
            <SecondaryButton type="button">Continue verification</SecondaryButton>
          </Link>
        )}
      </div>
    </div>
  );
}
