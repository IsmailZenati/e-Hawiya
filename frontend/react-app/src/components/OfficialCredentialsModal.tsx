import { SecondaryButton } from './Buttons';

type Props = {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  caseLabel?: string;
  digitalIdentifier: string | null;
  pinLastIssued: string | null;
  hasOfficialPin: boolean;
  error?: string | null;
};

export function OfficialCredentialsModal({
  open,
  onClose,
  loading,
  caseLabel,
  digitalIdentifier,
  pinLastIssued,
  hasOfficialPin,
  error,
}: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-creds-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="official-creds-title" className="text-lg font-semibold text-navy">
          Official account details
        </h2>
        {caseLabel && <p className="mt-1 text-sm text-slate-600">{caseLabel}</p>}

        {loading ? (
          <p className="mt-6 text-sm text-slate-600">Loading credentials…</p>
        ) : error ? (
          <p className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </p>
        ) : (
          <dl className="mt-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Digital Identifier
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold text-navy">
                {digitalIdentifier ?? '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Official PIN
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold text-navy">
                {pinLastIssued ?? (hasOfficialPin ? 'Issued (not recorded)' : 'Not issued yet')}
              </dd>
              {!pinLastIssued && hasOfficialPin && (
                <p className="mt-2 text-xs text-slate-600">
                  PIN exists but was created before admin recording. Use Forgot PIN or re-approve to
                  generate a new one.
                </p>
              )}
              {!hasOfficialPin && (
                <p className="mt-2 text-xs text-amber-800">
                  No PIN on file — ensure INTERNAL_API_SECRET is set and re-approve, or use Forgot PIN
                  on the login page.
                </p>
              )}
            </div>
          </dl>
        )}

        <div className="mt-6 flex justify-end">
          <SecondaryButton type="button" onClick={onClose}>
            Close
          </SecondaryButton>
        </div>
      </div>
    </div>
  );
}
