import { useEffect, useState } from 'react';
import {
  approveDeletionRequest,
  denyDeletionRequest,
  listIdentities,
  updateIdentityStatus,
  getErrorMessage,
} from '../api';
import { ResultCard } from '../components/ResultCard';
import { Toast } from '../components/Toast';
import { SecondaryButton } from '../components/Buttons';
import { RejectCaseModal } from '../components/RejectCaseModal';
import { StaffWorkspaceLink } from '../components/StaffWorkspaceLink';
import { Link } from 'react-router-dom';

type QueueMode = 'MANUAL_REVIEW' | 'PENDING' | 'DELETION_REQUESTS';

type IdentityRow = {
  _id?: string;
  id?: string;
  email?: string;
  cinNumber?: string;
  status?: string;
  updatedAt?: string;
  createdAt?: string;
  ocrScore?: number;
  faceScore?: number;
  livenessScore?: number;
  decision?: string;
  deletionRequest?: {
    reason?: string;
    message?: string;
    requestedAt?: string;
    status?: string;
  };
};

function summarizeCase(r: IdentityRow): { label: string; kind: 'good' | 'warn' | 'bad' | 'info' } {
  const status = String(r.status ?? '').toUpperCase();
  const decision = String(r.decision ?? '').toUpperCase();
  const ocr = typeof r.ocrScore === 'number' ? r.ocrScore : Number(r.ocrScore);
  const face = typeof r.faceScore === 'number' ? r.faceScore : Number(r.faceScore);
  const live = typeof r.livenessScore === 'number' ? r.livenessScore : Number(r.livenessScore);

  if (status.includes('REJECT')) return { label: 'Rejected', kind: 'bad' };
  if (decision === 'AUTO_APPROVED' || status.includes('APPROVED')) return { label: 'Legit', kind: 'good' };
  if (status.includes('MANUAL_REVIEW')) return { label: 'Suspicious', kind: 'warn' };
  if (status.includes('PENDING')) return { label: 'Pending', kind: 'info' };

  const lowSignals = [ocr, face, live].filter((n) => Number.isFinite(n)).filter((n) => Number(n) < 0.85);
  if (lowSignals.length >= 2) return { label: 'Suspicious', kind: 'warn' };
  return { label: 'Needs review', kind: 'info' };
}

function SummaryBadge({ label, kind }: { label: string; kind: 'good' | 'warn' | 'bad' | 'info' }) {
  const styles: Record<typeof kind, string> = {
    good: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warn: 'border-amber-200 bg-amber-50 text-amber-800',
    bad: 'border-rose-200 bg-rose-50 text-rose-800',
    info: 'border-slate-200 bg-slate-50 text-slate-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-1 text-[11px] font-semibold ${styles[kind]}`}>
      {label}
    </span>
  );
}

function formatDate(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

function queueButtonClass(active: boolean): string {
  return ['text-xs', active ? 'ring-2 ring-brand ring-offset-1' : ''].filter(Boolean).join(' ');
}

export function OperatorReview() {
  const [rows, setRows] = useState<IdentityRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [activeQueue, setActiveQueue] = useState<QueueMode>('MANUAL_REVIEW');
  const [rejectTarget, setRejectTarget] = useState<IdentityRow | null>(null);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setToast(null);
    try {
      const data =
        activeQueue === 'DELETION_REQUESTS'
          ? await listIdentities({ deletionPending: true, limit: 50 })
          : await listIdentities({ status: activeQueue, limit: 50 });
      setRows((data ?? []) as IdentityRow[]);
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQueue]);

  const doApprove = async (row: IdentityRow) => {
    const id = String(row.id ?? row._id ?? '');
    if (!id) return;
    setLoading(true);
    setToast(null);
    try {
      await updateIdentityStatus(id, { status: 'APPROVED_AFTER_REVIEW' });
      setToast({ type: 'success', msg: 'Approved.' });
      await load();
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  const confirmReject = async (reason: string) => {
    if (!rejectTarget) return;
    const id = String(rejectTarget.id ?? rejectTarget._id ?? '');
    if (!id) return;
    setRejectSubmitting(true);
    setToast(null);
    try {
      await updateIdentityStatus(id, { status: 'REJECTED_AFTER_REVIEW', reason });
      setToast({ type: 'success', msg: 'Case rejected.' });
      setRejectTarget(null);
      await load();
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setRejectSubmitting(false);
    }
  };

  const approveDeletion = async (row: IdentityRow) => {
    const id = String(row.id ?? row._id ?? '');
    if (!id) return;
    const label = [row.email, row.cinNumber].filter(Boolean).join(' · ');
    const ok = window.confirm(
      `Approve deletion for ${label || id}? This removes the identity record and official login credentials permanently.`,
    );
    if (!ok) return;
    setLoading(true);
    setToast(null);
    try {
      const res = await approveDeletionRequest(id);
      setToast({ type: 'success', msg: res.message });
      await load();
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  const denyDeletion = async (row: IdentityRow) => {
    const id = String(row.id ?? row._id ?? '');
    if (!id) return;
    const label = [row.email, row.cinNumber].filter(Boolean).join(' · ');
    const ok = window.confirm(
      `Deny deletion request for ${label || id}? The account will remain active and the user will be notified by email.`,
    );
    if (!ok) return;
    setLoading(true);
    setToast(null);
    try {
      const res = await denyDeletionRequest(id);
      setToast({ type: 'success', msg: res.message });
      await load();
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  const isDeletionQueue = activeQueue === 'DELETION_REQUESTS';

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <StaffWorkspaceLink />

      <RejectCaseModal
        open={rejectTarget !== null}
        onClose={() => {
          if (!rejectSubmitting) setRejectTarget(null);
        }}
        onConfirm={confirmReject}
        submitting={rejectSubmitting}
        caseLabel={
          rejectTarget
            ? [rejectTarget.email, rejectTarget.cinNumber].filter(Boolean).join(' · ') || undefined
            : undefined
        }
      />

      <ResultCard title="Operator — review queue">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-700">
            {isDeletionQueue
              ? 'Review account deletion requests submitted by citizens.'
              : 'Process verification cases flagged as risky (approve / reject).'}
          </p>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              type="button"
              disabled={loading}
              onClick={() => setActiveQueue('MANUAL_REVIEW')}
              className={queueButtonClass(activeQueue === 'MANUAL_REVIEW')}
            >
              Risk queue
            </SecondaryButton>
            <SecondaryButton
              type="button"
              disabled={loading}
              onClick={() => setActiveQueue('PENDING')}
              className={queueButtonClass(activeQueue === 'PENDING')}
            >
              Pending
            </SecondaryButton>
            <SecondaryButton
              type="button"
              disabled={loading}
              onClick={() => setActiveQueue('DELETION_REQUESTS')}
              className={queueButtonClass(activeQueue === 'DELETION_REQUESTS')}
            >
              Deletion requests
            </SecondaryButton>
            <SecondaryButton type="button" disabled={loading} onClick={load} className="text-xs">
              {loading ? 'Loading…' : 'Refresh'}
            </SecondaryButton>
          </div>
        </div>
      </ResultCard>

      <ResultCard title={isDeletionQueue ? 'Deletion requests' : 'Cases'}>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-600">
            {isDeletionQueue ? 'No pending deletion requests.' : 'No cases found.'}
          </p>
        ) : isDeletionQueue ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Email
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    CIN
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Reason
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Message
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Requested
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const key = String(r.id ?? r._id ?? r.email ?? Math.random());
                  const dr = r.deletionRequest;
                  return (
                    <tr key={key} className="hover:bg-slate-50 align-top">
                      <td className="px-3 py-2 text-slate-800">{r.email ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-700">{r.cinNumber ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-700">{r.status ?? '—'}</td>
                      <td className="max-w-[200px] px-3 py-2 text-slate-800">{dr?.reason ?? '—'}</td>
                      <td className="max-w-[240px] px-3 py-2 text-slate-600 whitespace-pre-wrap">
                        {dr?.message?.trim() ? dr.message : '—'}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-600">{formatDate(dr?.requestedAt)}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <Link to={`/staff/operator/${String(r.id ?? r._id ?? '')}`}>
                            <SecondaryButton type="button" disabled={loading} className="text-xs">
                              Details
                            </SecondaryButton>
                          </Link>
                          <SecondaryButton
                            type="button"
                            disabled={loading}
                            onClick={() => approveDeletion(r)}
                            className="text-xs"
                          >
                            Approve deletion
                          </SecondaryButton>
                          <SecondaryButton
                            type="button"
                            disabled={loading}
                            onClick={() => denyDeletion(r)}
                            className="text-xs border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            Deny
                          </SecondaryButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Email
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    CIN
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Statut
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Summary
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Score
                  </th>
                  <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const key = String(r.id ?? r._id ?? r.email ?? Math.random());
                  const summary = summarizeCase(r);
                  return (
                    <tr key={key} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-slate-800">{r.email ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-700">{r.cinNumber ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-700">{r.status ?? '—'}</td>
                      <td className="px-3 py-2">
                        <SummaryBadge label={summary.label} kind={summary.kind} />
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        <span className="font-mono text-xs">
                          {[
                            r.ocrScore != null ? `ocr:${Number(r.ocrScore).toFixed(2)}` : null,
                            r.faceScore != null ? `face:${Number(r.faceScore).toFixed(2)}` : null,
                            r.livenessScore != null ? `live:${Number(r.livenessScore).toFixed(2)}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex gap-2">
                          <Link to={`/staff/operator/${String(r.id ?? r._id ?? '')}`}>
                            <SecondaryButton type="button" disabled={loading} className="text-xs">
                              Details
                            </SecondaryButton>
                          </Link>
                          <SecondaryButton
                            type="button"
                            disabled={loading}
                            onClick={() => doApprove(r)}
                            className="text-xs"
                          >
                            Approve
                          </SecondaryButton>
                          <SecondaryButton
                            type="button"
                            disabled={loading}
                            onClick={() => setRejectTarget(r)}
                            className="text-xs border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            Reject
                          </SecondaryButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ResultCard>
    </div>
  );
}
