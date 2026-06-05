import { useMemo, useState } from 'react';
import { StatusBadge } from './StatusBadge';

type Props = {
  flags: unknown;
};

function asNumber(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function pct01(v: unknown): string {
  const n = asNumber(v);
  if (n === null) return '—';
  const clamped = Math.max(0, Math.min(1, n));
  return `${Math.round(clamped * 100)}%`;
}

function formatReason(code: string): string {
  const pretty = code
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());

  const map: Record<string, string> = {
    OCR_FIELDS_INVALID: 'OCR fields invalid',
    LOW_OCR_SCORE: 'Low OCR score',
    LOW_FACE_SCORE: 'Low face match score',
    LOW_LIVENESS_SCORE: 'Low liveness score',
    MISSING_ID_DOCUMENT_IMAGE: 'Missing ID document image',
    MISSING_SELFIE: 'Missing selfie',
    MISSING_LIVENESS_VIDEO: 'Missing liveness video',
  };
  return map[code] ?? pretty;
}

export function VerificationFlagsPanel({ flags }: Props) {
  const [copied, setCopied] = useState(false);

  const normalized = useMemo(() => {
    if (!flags) return null;
    if (typeof flags === 'string') {
      try {
        return JSON.parse(flags) as Record<string, unknown>;
      } catch {
        return { raw: flags } as Record<string, unknown>;
      }
    }
    if (typeof flags === 'object') return flags as Record<string, unknown>;
    return { raw: flags } as Record<string, unknown>;
  }, [flags]);

  const reasons = useMemo(() => {
    const list = (normalized as any)?.reasons;
    return Array.isArray(list) ? list.map(String).filter(Boolean) : [];
  }, [normalized]);

  const scores = (normalized as any)?.scores ?? {};
  const thresholds = (normalized as any)?.thresholds ?? {};
  const checks = (normalized as any)?.checks ?? {};
  const decision = (normalized as any)?.decision ?? {};
  const rulesVersion = (normalized as any)?.rulesVersion;

  const scoreRows = [
    { key: 'ocr', label: 'OCR', score: scores.ocr, threshold: thresholds.ocr },
    { key: 'face', label: 'Face', score: scores.face, threshold: thresholds.face },
    { key: 'liveness', label: 'Liveness', score: scores.liveness, threshold: thresholds.liveness },
  ] as const;

  const checkRows = [
    { key: 'ocrFieldsValid', label: 'OCR fields valid', value: checks.ocrFieldsValid },
    { key: 'ocrScorePassed', label: 'OCR score passed', value: checks.ocrScorePassed },
    { key: 'faceScorePassed', label: 'Face score passed', value: checks.faceScorePassed },
    { key: 'livenessScorePassed', label: 'Liveness score passed', value: checks.livenessScorePassed },
  ] as const;

  const decisionEngine = String(decision.engine ?? '').trim();
  const decisionPath = String(decision.path ?? '').trim();

  const topBadges = (
    <div className="flex flex-wrap items-center gap-2">
      {decisionEngine && (
        <StatusBadge
          kind={decisionEngine === 'AUTO_APPROVED' ? 'success' : 'warning'}
          label={decisionEngine === 'AUTO_APPROVED' ? 'Auto-approved' : decisionEngine}
        />
      )}
      {decisionPath && (
        <StatusBadge kind={decisionPath === 'AUTO_APPROVE' ? 'success' : 'info'} label={decisionPath.replace(/_/g, ' ')} />
      )}
      {typeof rulesVersion === 'string' && rulesVersion.trim() && (
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700">
          Rules {rulesVersion}
        </span>
      )}
      {reasons.length === 0 ? (
        <StatusBadge kind="success" label="No system flags" />
      ) : (
        <StatusBadge kind="warning" label={`${reasons.length} flag${reasons.length === 1 ? '' : 's'}`} />
      )}
    </div>
  );

  const rawJson = useMemo(() => {
    try {
      return JSON.stringify(normalized, null, 2);
    } catch {
      return String(normalized ?? '');
    }
  }, [normalized]);

  return (
    <div className="space-y-3">
      {topBadges}

      {reasons.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <span
              key={r}
              className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800"
              title={r}
            >
              {formatReason(r)}
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Scores vs thresholds</p>
          <div className="space-y-2">
            {scoreRows.map((row) => {
              const s = asNumber(row.score);
              const t = asNumber(row.threshold);
              const ok = s !== null && t !== null ? s >= t : null;
              return (
                <div key={row.key} className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-800">{row.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-700">
                      {pct01(s)} / {pct01(t)}
                    </span>
                    {ok === null ? (
                      <span className="text-[11px] text-slate-500">—</span>
                    ) : ok ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        Pass
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-200">
                        Fail
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Checks</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {checkRows.map((row) => {
              const v = row.value;
              const ok = typeof v === 'boolean' ? v : null;
              return (
                <div key={row.key} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  <span className="text-xs text-slate-700">{row.label}</span>
                  {ok === null ? (
                    <span className="text-[11px] text-slate-500">—</span>
                  ) : ok ? (
                    <span className="text-[11px] font-semibold text-emerald-700">✓</span>
                  ) : (
                    <span className="text-[11px] font-semibold text-rose-700">✕</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <details className="rounded-xl border border-slate-200 bg-slate-50">
        <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-slate-700">
          Technical details (raw JSON)
        </summary>
        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">For debugging and support.</p>
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(rawJson);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1200);
                } catch {
                  // ignore (clipboard permission)
                }
              }}
            >
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="max-h-64 overflow-auto whitespace-pre rounded-lg border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-800">
            {rawJson}
          </pre>
        </div>
      </details>
    </div>
  );
}

