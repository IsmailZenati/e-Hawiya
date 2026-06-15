import { Link } from 'react-router-dom';
import { SecondaryButton } from '../components/Buttons';
import { ChangePinPanel } from '../components/ChangePinPanel';
import { DeleteAccountRequestPanel } from '../components/DeleteAccountRequestPanel';
import { useAccountSummary } from '../hooks/useAccountSummary';
import { statusLabel, statusTone } from '../lib/citizenIdentity';

const TONE_STYLES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-rose-200 bg-rose-50 text-rose-800',
  neutral: 'border-slate-200 bg-slate-50 text-slate-700',
} as const;

export function AccountSettings() {
  const { summary, loading, refresh } = useAccountSummary(true);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card-panel animate-pulse space-y-4">
          <div className="h-6 w-48 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-24 rounded bg-slate-100" />
        </div>
      </div>
    );
  }

  const tone = statusTone(summary?.identityStatus);
  const toneClass = TONE_STYLES[tone];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">Your account</p>
        <h1 className="text-2xl font-semibold text-navy">Account settings</h1>
        <p className="text-sm text-slate-600">
          Manage your official PIN and account preferences linked to your Mobile ID request.
        </p>
      </header>

      <section className="card-panel space-y-4">
        <h2 className="text-base font-semibold text-navy">Profile overview</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Applicant email</dt>
            <dd className="mt-1 text-slate-900">{summary?.applicantEmail ?? summary?.identity?.email ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">CIN</dt>
            <dd className="mt-1 font-mono text-slate-900">{summary?.cinNumber ?? '—'}</dd>
          </div>
          {summary?.digitalIdentifier && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Digital Identifier</dt>
              <dd className="mt-1 font-mono text-lg text-navy">{summary.digitalIdentifier}</dd>
            </div>
          )}
        </dl>
        {summary?.hasIdentity && summary.identityStatus && (
          <div className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${toneClass}`}>
            {statusLabel(summary.identityStatus)}
          </div>
        )}
        {summary?.deletionRequestPending && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            A deletion request is pending review. Our team will contact you by email.
          </p>
        )}
        <Link to="/results" className="inline-block text-sm text-brand underline">
          View verification results
        </Link>
      </section>

      {summary?.hasOfficialPin && summary.applicantEmail && <ChangePinPanel />}

      {summary?.hasIdentity && (
        <DeleteAccountRequestPanel
          deletionRequestPending={summary.deletionRequestPending}
          onSubmitted={refresh}
        />
      )}

      {!summary?.hasIdentity && (
        <section className="card-panel text-sm text-slate-600">
          <p>Complete identity verification to manage account deletion requests.</p>
          <Link to="/verify" className="mt-3 inline-block no-underline hover:no-underline">
            <SecondaryButton type="button">Start verification</SecondaryButton>
          </Link>
        </section>
      )}
    </div>
  );
}
