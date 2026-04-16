import { useEffect, useState } from 'react';
import { listAuditLogs, getErrorMessage } from '../api';
import { ResultCard } from '../components/ResultCard';
import { Toast } from '../components/Toast';
import { SecondaryButton } from '../components/Buttons';

type AuditRow = {
  _id?: string;
  action?: string;
  actorId?: string | null;
  path?: string;
  timestamp?: string;
  details?: Record<string, unknown>;
};

export function Audit() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const load = async () => {
    setLoading(true);
    setToast(null);
    try {
      const data = await listAuditLogs();
      setRows((data ?? []) as AuditRow[]);
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <ResultCard title="Auditor - traceability & compliance">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-700">
            Review audit logs for operations and access.
          </p>
          <SecondaryButton type="button" disabled={loading} onClick={load} className="text-xs">
            {loading ? 'Loading…' : 'Refresh'}
          </SecondaryButton>
        </div>
      </ResultCard>

      <ResultCard title="Audit log">
        {rows.length === 0 ? (
          <p className="text-sm text-slate-600">No entries found.</p>
        ) : (
          <div className="space-y-2">
            {rows.slice(0, 100).map((r, idx) => (
              <div key={String(r._id ?? idx)} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">{r.action ?? '—'}</span>
                  <span>{r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  <span className="text-slate-500">Actor:</span> {String(r.actorId ?? '—')} ·{' '}
                  <span className="text-slate-500">Path:</span> {r.path ?? '—'}
                </p>
                {r.details && (
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2 font-mono text-[11px] text-slate-800">
                    {JSON.stringify(r.details, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </ResultCard>
    </div>
  );
}

