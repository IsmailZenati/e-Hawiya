import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAuditLogs, getErrorMessage } from '../api';
import { ResultCard } from '../components/ResultCard';
import { Toast } from '../components/Toast';
import { SecondaryButton, PrimaryButton } from '../components/Buttons';
import { StaffWorkspaceLink } from '../components/StaffWorkspaceLink';
import {
  AUDIT_ACTION_OPTIONS,
  AUDIT_QUICK_FILTERS,
  categoryBadgeClass,
  computeAuditAnalytics,
  formatActorLabel,
  normalizeAuditRow,
  relativeTime,
  rowMatchesQuickFilter,
  rowSearchBlob,
  shortenId,
  type AuditRowLike,
} from '../lib/auditLogPresentation';

type AuditRow = AuditRowLike & { _id?: string };
type SortOrder = 'newest' | 'oldest';
const PAGE_SIZE = 30;

function StatCard({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function Audit() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [actionFilter, setActionFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [identityFilter, setIdentityFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [quickFilter, setQuickFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [applied, setApplied] = useState({
    action: '',
    actorId: '',
    identityId: '',
    startDate: '',
    endDate: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setToast(null);
    try {
      const params: Parameters<typeof listAuditLogs>[0] = {};
      if (applied.action) params.action = applied.action;
      if (applied.actorId.trim()) params.actorId = applied.actorId.trim();
      if (applied.identityId.trim()) params.identityId = applied.identityId.trim();
      if (applied.startDate) params.startDate = new Date(applied.startDate).toISOString();
      if (applied.endDate) {
        const end = new Date(applied.endDate);
        end.setHours(23, 59, 59, 999);
        params.endDate = end.toISOString();
      }
      const data = await listAuditLogs(params);
      setRows((data ?? []) as AuditRow[]);
      setPage(0);
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, [applied]);

  useEffect(() => {
    load();
  }, [load]);

  const applyFilters = () => {
    setApplied({
      action: actionFilter,
      actorId: actorFilter,
      identityId: identityFilter,
      startDate,
      endDate,
    });
  };

  const clearFilters = () => {
    setActionFilter('');
    setActorFilter('');
    setIdentityFilter('');
    setSearchText('');
    setStartDate('');
    setEndDate('');
    setQuickFilter('all');
    setApplied({ action: '', actorId: '', identityId: '', startDate: '', endDate: '' });
  };

  const analytics = useMemo(() => computeAuditAnalytics(rows), [rows]);

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    let list = rows.filter((r) => rowMatchesQuickFilter(r, quickFilter));
    if (q) list = list.filter((r) => rowSearchBlob(r).includes(q));
    list.sort((a, b) => {
      const ta = new Date(a.timestamp ?? 0).getTime();
      const tb = new Date(b.timestamp ?? 0).getTime();
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return list;
  }, [rows, searchText, sortOrder, quickFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pageRows = filteredRows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="space-y-4" data-testid="audit-log-v2">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <StaffWorkspaceLink />

      {/* Analytics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total events" value={analytics.total} hint="Loaded from server" />
        <StatCard label="Last 24 hours" value={analytics.last24h} />
        <StatCard label="Status changes" value={analytics.byCategory.status} />
        <StatCard
          label="Verification"
          value={analytics.byCategory.verification}
          hint={`${analytics.byCategory.document} document uploads`}
        />
      </div>

      <ResultCard title="Audit log">
        <p className="mb-4 text-sm text-slate-600">
          Human-readable activity trail. Use quick filters or event type — no raw JSON unless you expand a row.
        </p>

        {/* Quick filter chips */}
        <div className="mb-4 flex flex-wrap gap-2">
          {AUDIT_QUICK_FILTERS.map((chip) => {
            const count =
              chip.id === 'all'
                ? rows.length
                : rows.filter((r) => rowMatchesQuickFilter(r, chip.id)).length;
            const active = quickFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setQuickFilter(chip.id);
                  setPage(0);
                }}
                className={[
                  'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                  active
                    ? 'border-brand bg-brand text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-brand hover:text-brand',
                ].join(' ')}
              >
                {chip.label}
                <span className={active ? 'text-white/80' : 'text-slate-400'}> ({count})</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-medium text-slate-600">
            Event type (server filter)
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {AUDIT_ACTION_OPTIONS.map((o) => (
                <option key={o.value || 'all'} value={o.value}>
                  {o.label}
                  {o.value && analytics.byEventKey[o.value] != null ? ` (${analytics.byEventKey[o.value]})` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Application ID
            <input
              type="text"
              value={identityFilter}
              onChange={(e) => setIdentityFilter(e.target.value)}
              placeholder="Filter by application"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-800"
            />
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Actor ID
            <input
              type="text"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              placeholder="Staff or user id"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-800"
            />
          </label>

          <label className="block text-xs font-medium text-slate-600">
            From
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </label>

          <label className="block text-xs font-medium text-slate-600">
            To
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </label>

          <label className="block text-xs font-medium text-slate-600">
            Sort
            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as SortOrder);
                setPage(0);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-600 sm:col-span-2 lg:col-span-3">
            Search
            <input
              type="search"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(0);
              }}
              placeholder="Status, scores, endpoint, application id…"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PrimaryButton type="button" disabled={loading} onClick={applyFilters} className="text-xs">
            Apply server filters
          </PrimaryButton>
          <SecondaryButton type="button" disabled={loading} onClick={clearFilters} className="text-xs">
            Clear all
          </SecondaryButton>
          <SecondaryButton type="button" disabled={loading} onClick={load} className="text-xs">
            {loading ? 'Refreshing…' : 'Refresh'}
          </SecondaryButton>
        </div>
      </ResultCard>

      {/* Table */}
      <ResultCard title={`Events (${filteredRows.length})`}>
        {loading && rows.length === 0 ? (
          <p className="text-sm text-slate-600">Loading…</p>
        ) : pageRows.length === 0 ? (
          <p className="text-sm text-slate-600">No events match your filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-2 py-2">Type</th>
                  <th className="px-2 py-2">What happened</th>
                  <th className="hidden px-2 py-2 md:table-cell">Application</th>
                  <th className="hidden px-2 py-2 sm:table-cell">Actor</th>
                  <th className="px-2 py-2 text-right">When</th>
                  <th className="px-2 py-2 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.map((row) => {
                  const id = String(row._id ?? `${row.timestamp}-${row.path}`);
                  const n = normalizeAuditRow(row);
                  const when = row.timestamp ? new Date(row.timestamp).toLocaleString() : '—';
                  const expanded = expandedId === id;

                  return (
                    <Fragment key={id}>
                      <tr className="hover:bg-slate-50/80">
                        <td className="px-2 py-3 align-top">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${categoryBadgeClass(n.category)}`}
                          >
                            {n.label}
                          </span>
                        </td>
                        <td className="px-2 py-3 align-top">
                          <p className="font-medium text-slate-800">{n.summary}</p>
                          {n.fields.length > 0 && (
                            <p className="mt-1 text-xs text-slate-500">
                              {n.fields.map((f) => `${f.label}: ${f.value}`).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="hidden px-2 py-3 align-top md:table-cell">
                          {n.identityId ? (
                            <Link
                              to={`/staff/operator/${n.identityId}`}
                              className="font-mono text-xs text-brand hover:underline"
                              title={n.identityId}
                            >
                              {shortenId(n.identityId, 8)}
                            </Link>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="hidden px-2 py-3 align-top sm:table-cell">
                          <span className="text-xs text-slate-600" title={n.actorId ?? undefined}>
                            {formatActorLabel(n.actorId)}
                          </span>
                        </td>
                        <td className="px-2 py-3 align-top text-right">
                          <span className="text-xs text-slate-600" title={when}>
                            {relativeTime(row.timestamp)}
                          </span>
                        </td>
                        <td className="px-2 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : id)}
                            className="text-[11px] text-slate-400 hover:text-slate-700"
                            aria-label={expanded ? 'Collapse' : 'Expand'}
                          >
                            {expanded ? '▲' : '▼'}
                          </button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={6} className="px-4 py-2 text-xs text-slate-600">
                            <span className="text-slate-400">Time</span> {when}
                            {n.path && (
                              <>
                                {' · '}
                                <span className="text-slate-400">Path</span> <code>{n.path}</code>
                              </>
                            )}
                            {n.rawAction && (
                              <>
                                {' · '}
                                <span className="text-slate-400">Code</span> {n.rawAction}
                              </>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredRows.length > PAGE_SIZE && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">
              {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredRows.length)} of{' '}
              {filteredRows.length}
            </span>
            <div className="flex gap-2">
              <SecondaryButton
                type="button"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="text-xs"
              >
                Previous
              </SecondaryButton>
              <SecondaryButton
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="text-xs"
              >
                Next
              </SecondaryButton>
            </div>
          </div>
        )}
      </ResultCard>
    </div>
  );
}
