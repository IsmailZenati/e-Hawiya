import { useEffect, useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { ResultCard } from '../components/ResultCard';

type State = {
  identityId?: string
  identity?: Record<string, unknown>
  ocrResult?: Record<string, unknown> | null
  ocrValid?: Record<string, unknown> | null
  faceResult?: Record<string, unknown> | null
  faceEmbedding?: number[] | null
  faceCompareResult?: Record<string, unknown> | null
  livenessResult?: Record<string, unknown> | null
  decisionResult?: Record<string, unknown> | null
  digitalIdentifier?: string | null
  officialPin?: { digitalIdentifier: string; pin: string } | null
};

const LAST_RUN_KEY = 'ehawiya:lastRun';

export function Results() {
  const locState = useLocation().state as State | null;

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
        // ignore storage failures (private mode, quota, etc.)
      }
    }
  }, [locState]);

  if (!s) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-800 shadow-soft">
        <h2 className="text-base font-semibold text-slate-900">Results</h2>
        <p className="mt-1 text-sm text-slate-700">
          Complete the flow on{' '}
          <Link to="/verify" className="underline">
            Identity Verification
          </Link>{' '}
          to see the latest evaluation here.
        </p>
        <p className="mt-2 text-xs text-slate-600">
          Tip: Results are saved locally after a successful run so that refresh and deep links keep the
          most recent outcome.
        </p>
      </div>
    );
  }

  const dec = s.decisionResult;
  const decision =
    dec && typeof (dec as { decision?: string }).decision === 'string'
      ? (dec as { decision: string }).decision
      : null;

  return (
    <div className="space-y-4">
      <ResultCard title="Identity">
        <div className="text-sm text-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>ID</span>
            <span className="font-mono text-[11px] text-slate-700">
              {s.identityId ?? '—'}
            </span>
          </div>
          {s.identity && (
            <div className="mt-2 space-y-1 text-xs text-slate-700">
              <p>
                <span className="text-slate-600">Name:</span>{' '}
                {String((s.identity as { firstName?: string }).firstName ?? '—')}{' '}
                {String((s.identity as { lastName?: string }).lastName ?? '')}
              </p>
              <p>
                <span className="text-slate-600">DOB:</span>{' '}
                {String((s.identity as { dob?: string }).dob ?? '—')}
              </p>
              <p>
                <span className="text-slate-600">CIN:</span>{' '}
                {String((s.identity as { cinNumber?: string }).cinNumber ?? '—')}
              </p>
              {(s.identity as { status?: string }).status && (
                <p>
                  <span className="text-slate-600">Status:</span>{' '}
                  {String((s.identity as { status: string }).status)}
                </p>
              )}
            </div>
          )}
        </div>
      </ResultCard>

      <ResultCard title="Verification result">
        {decision === 'AUTO_APPROVED' ? (
          <div className="space-y-1 text-sm text-slate-800">
            <p className="font-semibold text-slate-900">You’re verified — welcome aboard!</p>
            <p className="text-xs text-slate-600">
              Your account has been approved. We’ve sent you a confirmation email with next steps.
            </p>
          </div>
        ) : (
          <div className="space-y-1 text-sm text-slate-800">
            <p className="font-semibold text-slate-900">
              Your verification is under review.
            </p>
            <p className="text-xs text-slate-600">
              We’ll notify you by email once the review is completed. You don’t need to do anything
              right now.
            </p>
          </div>
        )}
      </ResultCard>

      {(s.officialPin || s.digitalIdentifier) && (
        <ResultCard title="Official login">
          {s.officialPin ? (
            <div className="space-y-1 text-sm text-slate-800">
              <p>
                <span className="text-slate-600">Digital Identifier:</span>{' '}
                <span className="font-mono">{s.officialPin.digitalIdentifier}</span>
              </p>
              <p>
                <span className="text-slate-600">PIN (shown once):</span>{' '}
                <span className="font-mono">{s.officialPin.pin}</span>
              </p>
              <p className="text-xs text-slate-600">
                Save your PIN now. For security, it may not be shown again.
              </p>
            </div>
          ) : (
            <div className="space-y-1 text-sm text-slate-800">
              <p>
                <span className="text-slate-600">Digital Identifier:</span>{' '}
                <span className="font-mono">{s.digitalIdentifier}</span>
              </p>
              <p className="text-xs text-slate-600">
                PIN will be issued after approval.
              </p>
            </div>
          )}
        </ResultCard>
      )}

      <p className="pt-1 text-xs text-slate-600">
        <Link to="/verify" className="underline">
          ← Back to Identity Verification
        </Link>
      </p>
    </div>
  );
}
