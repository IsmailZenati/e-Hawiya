import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  deleteIdentity,
  getErrorMessage,
  getOfficialCredentialsByCin,
  listIdentities,
  updateIdentityContact,
  updateIdentityStatus,
} from '../api';
import { Toast } from '../components/Toast';
import { StatusBadge } from '../components/StatusBadge';
import { SecondaryButton } from '../components/Buttons';
import { RejectCaseModal } from '../components/RejectCaseModal';
import { OfficialCredentialsModal } from '../components/OfficialCredentialsModal';
import { StaffWorkspaceLink } from '../components/StaffWorkspaceLink';
import { useAuth } from '../contexts/AuthContext';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'MANUAL_REVIEW', label: 'Manual review' },
  { value: 'AUTO_APPROVED', label: 'Auto approved' },
  { value: 'AUTO_REJECTED', label: 'Auto rejected' },
  { value: 'APPROVED_AFTER_REVIEW', label: 'Approved (review)' },
  { value: 'REJECTED_AFTER_REVIEW', label: 'Rejected (review)' },
] as const;

const SETTABLE_STATUSES = [
  'PENDING',
  'MANUAL_REVIEW',
  'APPROVED_AFTER_REVIEW',
  'REJECTED_AFTER_REVIEW',
  'AUTO_APPROVED',
  'AUTO_REJECTED',
] as const;

type IdentityRow = {
  _id?: string;
  id?: string;
  email?: string;
  cinNumber?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  status?: string;
  decision?: string;
  ocrScore?: number;
  faceScore?: number;
  livenessScore?: number;
  createdAt?: string;
  updatedAt?: string;
};

function rowId(row: IdentityRow): string {
  return String(row.id ?? row._id ?? '');
}

function statusBadgeKind(status: string): 'success' | 'error' | 'warning' | 'info' {
  const s = status.toUpperCase();
  if (s.includes('APPROVED')) return 'success';
  if (s.includes('REJECT')) return 'error';
  if (s === 'MANUAL_REVIEW') return 'warning';
  return 'info';
}

function formatDate(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

export function Identities() {
  const { hasRole } = useAuth();
  const [rows, setRows] = useState<IdentityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [emailFilter, setEmailFilter] = useState('');
  const [cinFilter, setCinFilter] = useState('');
  const [rejectPending, setRejectPending] = useState<{
    row: IdentityRow;
    status: string;
  } | null>(null);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [credentialsTarget, setCredentialsTarget] = useState<IdentityRow | null>(null);
  const [credentialsLoading, setCredentialsLoading] = useState(false);
  const [credentialsError, setCredentialsError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<{
    digitalIdentifier: string | null;
    pinLastIssued: string | null;
    hasOfficialPin: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await listIdentities({
        status: statusFilter || undefined,
        email: emailFilter.trim() || undefined,
        cinNumber: cinFilter.trim() || undefined,
        limit: 100,
      });
      setRows((data ?? []) as IdentityRow[]);
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, emailFilter, cinFilter]);

  useEffect(() => {
    if (!hasRole('admin')) {
      setToast({ type: 'error', msg: 'Access denied. Admin role required.' });
      return;
    }
    load();
  }, [hasRole, load]);

  const handleSetStatus = async (row: IdentityRow, status: string, reason?: string) => {
    const id = rowId(row);
    if (!id) return;

    if (status.includes('REJECT')) {
      setRejectPending({ row, status });
      return;
    }

    try {
      await updateIdentityStatus(id, { status, reason });
      setToast({ type: 'success', msg: `Status updated to ${status}.` });
      await load();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    }
  };

  const confirmReject = async (reason: string) => {
    if (!rejectPending) return;
    const id = rowId(rejectPending.row);
    if (!id) return;
    setRejectSubmitting(true);
    try {
      await updateIdentityStatus(id, {
        status: rejectPending.status,
        reason,
      });
      setToast({ type: 'success', msg: `Status updated to ${rejectPending.status}.` });
      setRejectPending(null);
      await load();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setRejectSubmitting(false);
    }
  };

  const handleEditEmail = async (row: IdentityRow) => {
    const id = rowId(row);
    if (!id) return;
    const next = window.prompt('Applicant email:', row.email ?? '');
    if (next === null) return;
    const email = next.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setToast({ type: 'error', msg: 'Invalid email address.' });
      return;
    }
    try {
      await updateIdentityContact(id, { email });
      setToast({ type: 'success', msg: 'Email updated.' });
      await load();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    }
  };

  const handleViewOfficialDetails = async (row: IdentityRow) => {
    const cin = String(row.cinNumber ?? '').trim();
    if (!/^\d{8}$/.test(cin)) {
      setToast({ type: 'error', msg: 'This row has no valid CIN.' });
      return;
    }
    setCredentialsTarget(row);
    setCredentials(null);
    setCredentialsError(null);
    setCredentialsLoading(true);
    try {
      const data = await getOfficialCredentialsByCin(cin);
      setCredentials({
        digitalIdentifier: data.digitalIdentifier,
        pinLastIssued: data.pinLastIssued,
        hasOfficialPin: data.hasOfficialPin,
      });
    } catch (err) {
      setCredentialsError(getErrorMessage(err));
    } finally {
      setCredentialsLoading(false);
    }
  };

  const handleDelete = async (row: IdentityRow) => {
    const id = rowId(row);
    if (!id) return;
    const label = row.email ?? row.cinNumber ?? id;
    const ok = window.confirm(
      `Delete identity "${label}" (CIN ${row.cinNumber ?? '—'})? Uploaded documents will remain on disk but the record is removed.`,
    );
    if (!ok) return;
    try {
      await deleteIdentity(id);
      setToast({ type: 'success', msg: 'Identity deleted.' });
      await load();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    }
  };

  if (!hasRole('admin')) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-soft">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">Access Denied</h2>
        <p className="text-sm text-slate-700">Admin role required to manage identities.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <RejectCaseModal
        open={rejectPending !== null}
        onClose={() => {
          if (!rejectSubmitting) setRejectPending(null);
        }}
        onConfirm={confirmReject}
        submitting={rejectSubmitting}
        caseLabel={
          rejectPending
            ? [rejectPending.row.email, rejectPending.row.cinNumber].filter(Boolean).join(' · ') ||
              undefined
            : undefined
        }
      />

      <OfficialCredentialsModal
        open={credentialsTarget !== null}
        onClose={() => {
          setCredentialsTarget(null);
          setCredentials(null);
          setCredentialsError(null);
        }}
        loading={credentialsLoading}
        caseLabel={
          credentialsTarget
            ? [credentialsTarget.email, credentialsTarget.cinNumber].filter(Boolean).join(' · ')
            : undefined
        }
        digitalIdentifier={credentials?.digitalIdentifier ?? null}
        pinLastIssued={credentials?.pinLastIssued ?? null}
        hasOfficialPin={credentials?.hasOfficialPin ?? false}
        error={credentialsError}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Identity management
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              View and manage citizen verification records — status, contact details, and cleanup.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StaffWorkspaceLink />
            <SecondaryButton type="button" onClick={load} disabled={loading}>
              {loading ? 'Loading…' : 'Refresh'}
            </SecondaryButton>
          </div>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Email contains</span>
            <input
              type="text"
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
              placeholder="e.g. @esprit.tn"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">CIN</span>
            <input
              type="text"
              value={cinFilter}
              onChange={(e) => setCinFilter(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="8 digits"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
            />
          </label>
        </div>

        <div className="mb-4">
          <SecondaryButton type="button" onClick={load} disabled={loading} className="text-xs">
            Apply filters
          </SecondaryButton>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-700">Loading identities…</div>
        ) : rows.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-700">No identities match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    CIN
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Email
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Name
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Status
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Scores
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Updated
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const id = rowId(row);
                  const status = String(row.status ?? '—');
                  return (
                    <tr key={id || row.email} className="hover:bg-slate-50">
                      <td className="px-3 py-3 font-mono text-xs text-slate-800">{row.cinNumber ?? '—'}</td>
                      <td className="px-3 py-3 text-slate-900">{row.email ?? '—'}</td>
                      <td className="px-3 py-3 text-slate-700">
                        {[row.firstName, row.lastName].filter(Boolean).join(' ') || '—'}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge kind={statusBadgeKind(status)} label={status} />
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                        {[
                          row.ocrScore != null ? `OCR ${Number(row.ocrScore).toFixed(2)}` : null,
                          row.faceScore != null ? `Face ${Number(row.faceScore).toFixed(2)}` : null,
                          row.livenessScore != null ? `Live ${Number(row.livenessScore).toFixed(2)}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">{formatDate(row.updatedAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-[320px] flex-col gap-2">
                          <div className="flex flex-wrap gap-2">
                            <Link to={`/staff/operator/${id}`}>
                              <SecondaryButton type="button" className="text-xs">
                                Open case
                              </SecondaryButton>
                            </Link>
                            <SecondaryButton
                              type="button"
                              onClick={() => handleEditEmail(row)}
                              className="text-xs"
                            >
                              Edit email
                            </SecondaryButton>
                            <SecondaryButton
                              type="button"
                              onClick={() => handleDelete(row)}
                              className="border-red-200 text-xs text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </SecondaryButton>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
                              defaultValue=""
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v) {
                                  handleSetStatus(row, v);
                                  e.target.value = '';
                                }
                              }}
                            >
                              <option value="">Set status…</option>
                              {SETTABLE_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            {(status.includes('APPROVED') || row.decision === 'AUTO_APPROVED') && (
                              <SecondaryButton
                                type="button"
                                className="text-xs"
                                onClick={() => handleViewOfficialDetails(row)}
                              >
                                View details
                              </SecondaryButton>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
