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
  livenessResult?: Record<string, unknown> | null
  decisionResult?: Record<string, unknown> | null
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
      <div className="rounded-2xl border border-slate-800 bg-surface-alt/70 p-5 text-sm text-slate-200 shadow-soft">
        <h2 className="text-base font-semibold text-slate-50">Results</h2>
        <p className="mt-1 text-sm text-slate-300">
          Complete the flow on{' '}
          <Link to="/verify" className="underline">
            Identity Verification
          </Link>{' '}
          to see the latest evaluation here.
        </p>
        <p className="mt-2 text-xs text-slate-500">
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
          <p className="text-sm text-slate-300">
            You refreshed or opened this page directly. Showing the most recent saved verification result.
          </p>
          <button
            type="button"
            className="mt-2 inline-flex text-xs text-slate-400 underline hover:text-slate-200"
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
        <div className="text-sm text-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>ID</span>
            <span className="font-mono text-[11px] text-slate-300">
              {s.identityId ?? '—'}
            </span>
          </div>
          {s.identity && (
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950/60 p-2 font-mono text-[11px] text-slate-200">
              {JSON.stringify(s.identity, null, 2)}
            </pre>
          )}
        </div>
      </ResultCard>

      <div className="grid gap-4 md:grid-cols-2">
        <ResultCard title="OCR">
          {s.ocrResult ? (
            <>
              <p className="text-sm">
                <span className="text-slate-400">ocr_score:</span>{' '}
                {(s.ocrResult as { ocr_score?: number }).ocr_score ?? '—'}
              </p>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950/60 p-2 font-mono text-[11px] text-slate-200">
                {JSON.stringify(s.ocrResult, null, 2)}
              </pre>
            </>
          ) : (
            <p className="text-sm text-slate-400">No OCR result.</p>
          )}
          {s.ocrValid && (
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950/60 p-2 font-mono text-[11px] text-slate-200">
              Validate: {JSON.stringify(s.ocrValid, null, 2)}
            </pre>
          )}
        </ResultCard>

        <ResultCard title="Face">
          {s.faceResult ? (
            <>
              <p className="text-sm">
                <span className="text-slate-400">face_detected:</span>{' '}
                {String((s.faceResult as { face_detected?: boolean }).face_detected ?? '—')}
              </p>
              {Array.isArray(s.faceEmbedding) && s.faceEmbedding.length > 0 && (
                <p className="mt-1 text-sm">
                  <span className="text-slate-400">embedding:</span> {arrPreview(s.faceEmbedding)}
                </p>
              )}
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950/60 p-2 font-mono text-[11px] text-slate-200">
                {JSON.stringify(s.faceResult, null, 2)}
              </pre>
            </>
          ) : (
            <p className="text-sm text-slate-400">No face result.</p>
          )}
        </ResultCard>
      </div>

      <ResultCard title="Liveness">
        {s.livenessResult ? (
          <>
            <p className="text-sm">
              <span className="text-slate-400">liveness_score:</span>{' '}
              {(s.livenessResult as { liveness_score?: number }).liveness_score ?? '—'}
            </p>
            <p className="text-sm">
              <span className="text-slate-400">is_live:</span>{' '}
              {String((s.livenessResult as { is_live?: boolean }).is_live ?? '—')}
            </p>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950/60 p-2 font-mono text-[11px] text-slate-200">
              {JSON.stringify(s.livenessResult, null, 2)}
            </pre>
          </>
        ) : (
          <p className="text-sm text-slate-400">No liveness result.</p>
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
        <p className="text-sm">
          <span className="text-slate-400">confidence:</span>{' '}
          {conf != null ? conf.toFixed(3) : '—'}
        </p>
        {dec && (dec as { rules_version?: string }).rules_version && (
          <p className="text-sm">
            <span className="text-slate-400">rules_version:</span>{' '}
            {(dec as { rules_version: string }).rules_version}
          </p>
        )}
        {dec && (
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950/60 p-2 font-mono text-[11px] text-slate-200">
            {JSON.stringify(dec, null, 2)}
          </pre>
        )}
      </ResultCard>

      <p className="pt-1 text-xs text-slate-400">
        <Link to="/verify" className="underline">
          ← Back to Identity Verification
        </Link>
      </p>
    </div>
  );
}
