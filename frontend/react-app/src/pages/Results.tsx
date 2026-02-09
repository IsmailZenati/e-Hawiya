import { useEffect, useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { ResultCard } from '../components/ResultCard';
import { StatusBadge } from '../components/StatusBadge';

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

function arrPreview(arr: unknown[], max = 8): string {
  if (arr.length <= max) return JSON.stringify(arr);
  return '[' + (arr as number[]).slice(0, max).join(', ') + ', ... ] (' + arr.length + ' dims)';
}

export function Results() {
  const locState = useLocation().state as State | null;
  const [cleared, setCleared] = useState(false);

  const stored = useMemo<State | null>(() => {
    if (cleared) return null;
    try {
      const raw = localStorage.getItem(LAST_RUN_KEY);
      return raw ? (JSON.parse(raw) as State) : null;
    } catch {
      return null;
    }
  }, [cleared]);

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
  const conf =
    dec && typeof (dec as { confidence?: number }).confidence === 'number'
      ? (dec as { confidence: number }).confidence
      : null;
  const decision =
    dec && typeof (dec as { decision?: string }).decision === 'string'
      ? (dec as { decision: string }).decision
      : null;

  return (
    <div className="space-y-4">
      {locState == null && stored != null && (
        <ResultCard
          title="Loaded from last run"
          badge={<StatusBadge kind="info" label="Restored from local storage" />}
        >
          <p className="text-sm text-slate-700">
            You refreshed or opened this page directly. Showing the most recent saved verification result.
          </p>
          <button
            type="button"
            className="mt-2 inline-flex text-xs text-slate-600 underline hover:text-slate-900"
            onClick={() => {
              localStorage.removeItem(LAST_RUN_KEY);
              setCleared(true);
            }}
          >
            Clear saved results
          </button>
        </ResultCard>
      )}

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

      <div className="grid gap-4 md:grid-cols-2">
        <ResultCard title="OCR">
          {s.ocrResult ? (
            <>
              <p className="text-sm text-slate-800">
                <span className="text-slate-600">OCR confidence:</span>{' '}
                {((s.ocrResult as { ocr_score?: number }).ocr_score ?? 0).toFixed(2)}
              </p>
              {Array.isArray((s.ocrResult as { fraudFlags?: string[] }).fraudFlags) &&
                (s.ocrResult as { fraudFlags?: string[] }).fraudFlags!.length > 0 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Flags:{' '}
                    {(s.ocrResult as { fraudFlags?: string[] }).fraudFlags!.join(', ')}
                  </p>
                )}
            </>
          ) : (
            <p className="text-sm text-slate-600">No OCR result.</p>
          )}
          {s.ocrValid && (
            <p className="mt-2 text-sm text-slate-800">
              <span className="text-slate-600">Validation:</span>{' '}
              {(s.ocrValid as { valid?: boolean }).valid ? 'Valid' : 'Invalid'} ·{' '}
              <span className="text-slate-600">Quality:</span>{' '}
              {((s.ocrValid as { qualityScore?: number }).qualityScore ?? 0).toFixed(2)}
            </p>
          )}
        </ResultCard>

        <ResultCard title="Face">
          {s.faceResult ? (
            <>
              <p className="text-sm text-slate-800">
                <span className="text-slate-600">face_detected:</span>{' '}
                {String((s.faceResult as { face_detected?: boolean }).face_detected ?? '—')}
              </p>
              {Array.isArray(s.faceEmbedding) && s.faceEmbedding.length > 0 && (
                <p className="mt-1 text-sm text-slate-800">
                  <span className="text-slate-600">embedding:</span> {arrPreview(s.faceEmbedding)}
                </p>
              )}
              {s.faceCompareResult && (
                <p className="mt-1 text-sm text-slate-800">
                  <span className="text-slate-600">match score:</span>{' '}
                  {((s.faceCompareResult as { score?: number }).score ?? 0).toFixed(3)} ·{' '}
                  <span className="text-slate-600">match:</span>{' '}
                  {String((s.faceCompareResult as { match?: boolean }).match ?? false)}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-600">No face result.</p>
          )}
        </ResultCard>
      </div>

      <ResultCard title="Liveness">
        {s.livenessResult ? (
          <>
            <p className="text-sm text-slate-800">
              <span className="text-slate-600">liveness_score:</span>{' '}
              {(s.livenessResult as { liveness_score?: number }).liveness_score ?? '—'}
            </p>
            <p className="text-sm text-slate-800">
              <span className="text-slate-600">is_live:</span>{' '}
              {String((s.livenessResult as { is_live?: boolean }).is_live ?? '—')}
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-600">No liveness result.</p>
        )}
      </ResultCard>

      <ResultCard
        title="Decision"
        badge={
          decision ? (
            <StatusBadge
              kind={
                decision === 'AUTO_APPROVED'
                  ? 'success'
                  : decision === 'AUTO_REJECTED'
                  ? 'error'
                  : 'warning'
              }
              label={decision}
            />
          ) : undefined
        }
      >
        <p className="text-sm text-slate-800">
          <span className="text-slate-600">confidence:</span>{' '}
          {conf != null ? conf.toFixed(3) : '—'}
        </p>
        {dec && (dec as { rules_version?: string }).rules_version && (
          <p className="text-sm text-slate-800">
            <span className="text-slate-600">rules_version:</span>{' '}
            {(dec as { rules_version: string }).rules_version}
          </p>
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
