export type AuditActionKey =
  | 'IDENTITY_CREATED'
  | 'IDENTITY_STATUS_CHANGED'
  | 'IDENTITY_ARTIFACT_UPLOADED'
  | 'IDENTITY_EVALUATION_UPDATED'
  | 'FACE_MATCH_RUN'
  | 'IDENTITY_DELETED'
  | 'HTTP_ACCESS'
  | string;

export type AuditCategory = 'lifecycle' | 'status' | 'verification' | 'document' | 'access' | 'other';

export type AuditRowLike = {
  _id?: string;
  action?: string;
  actorId?: string | null;
  userId?: string | null;
  method?: string;
  path?: string;
  timestamp?: string;
  details?: Record<string, unknown>;
};

export type NormalizedAuditEvent = {
  eventKey: string;
  label: string;
  category: AuditCategory;
  summary: string;
  fields: AuditDetailField[];
  actorId: string | null;
  identityId: string | null;
  timestamp?: string;
  path?: string;
  rawAction?: string;
};

export const AUDIT_ACTION_OPTIONS: {
  value: string;
  label: string;
  category: AuditCategory;
}[] = [
  { value: '', label: 'All event types', category: 'other' },
  { value: 'HTTP_ACCESS', label: 'API / auth access', category: 'access' },
  { value: 'IDENTITY_STATUS_CHANGED', label: 'Status changed', category: 'status' },
  { value: 'IDENTITY_EVALUATION_UPDATED', label: 'Scores updated', category: 'verification' },
  { value: 'FACE_MATCH_RUN', label: 'Face match', category: 'verification' },
  { value: 'IDENTITY_ARTIFACT_UPLOADED', label: 'Document uploaded', category: 'document' },
  { value: 'IDENTITY_CREATED', label: 'Application created', category: 'lifecycle' },
  { value: 'IDENTITY_DELETED', label: 'Application deleted', category: 'lifecycle' },
];

export const AUDIT_QUICK_FILTERS: { id: string; label: string; eventKey?: string; category?: AuditCategory }[] = [
  { id: 'all', label: 'All' },
  { id: 'access', label: 'API access', category: 'access' },
  { id: 'status', label: 'Status', category: 'status' },
  { id: 'verification', label: 'Verification', category: 'verification' },
  { id: 'document', label: 'Documents', category: 'document' },
  { id: 'lifecycle', label: 'Lifecycle', category: 'lifecycle' },
];

const CATEGORY_STYLES: Record<AuditCategory, string> = {
  lifecycle: 'border-violet-200 bg-violet-50 text-violet-800',
  status: 'border-sky-200 bg-sky-50 text-sky-800',
  verification: 'border-amber-200 bg-amber-50 text-amber-800',
  document: 'border-teal-200 bg-teal-50 text-teal-800',
  access: 'border-slate-200 bg-slate-100 text-slate-700',
  other: 'border-slate-200 bg-slate-50 text-slate-700',
};

const HTTP_PATH_LABELS: Record<string, string> = {
  '/auth/login': 'Staff login',
  '/auth/official/login': 'Official login',
  '/auth/official/issue-pin': 'Official PIN issued',
  '/auth/register': 'User registration',
  '/auth/followup/login': 'Applicant login',
  '/auth/followup/register': 'Applicant registration',
  '/users': 'Users list viewed',
  '/otp/send': 'OTP sent',
  '/otp/verify': 'OTP verified',
};

export function isHttpAccessRow(row: AuditRowLike): boolean {
  return !row.action && Boolean(row.path) && Boolean(row.method);
}

export function resolveEventKey(row: AuditRowLike): string {
  if (row.action) return row.action;
  if (isHttpAccessRow(row)) return 'HTTP_ACCESS';
  return 'UNKNOWN';
}

export function resolveActorId(row: AuditRowLike): string | null {
  return row.actorId ?? row.userId ?? null;
}

export function getActionMeta(action?: string) {
  const key = String(action ?? '').trim();
  const found = AUDIT_ACTION_OPTIONS.find((o) => o.value === key);
  if (found) {
    return { label: found.label, category: found.category, eventKey: key };
  }
  return {
    label: key ? key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : 'Unknown event',
    category: 'other' as AuditCategory,
    eventKey: key || 'UNKNOWN',
  };
}

export function categoryBadgeClass(category: AuditCategory): string {
  return CATEGORY_STYLES[category] ?? CATEGORY_STYLES.other;
}

export function shortenId(id: string | null | undefined, visible = 8): string {
  if (!id) return '—';
  const s = String(id);
  if (s.length <= visible + 3) return s;
  return `${s.slice(0, visible)}…`;
}

export function getIdentityId(row: AuditRowLike): string | null {
  const d = row.details ?? {};
  const fromDetails = d.identityId ?? d.identity_id;
  if (fromDetails) return String(fromDetails);
  const path = row.path ?? '';
  const m = path.match(/\/identities\/([a-f0-9]{24})/i);
  return m?.[1] ?? null;
}

function formatStatus(status: unknown): string {
  const s = String(status ?? '').trim();
  if (!s) return '—';
  return s
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatArtifactType(type: unknown): string {
  const t = String(type ?? '');
  const map: Record<string, string> = {
    cinFront: 'CIN front',
    cinBack: 'CIN back',
    passport: 'Passport',
    selfie: 'Selfie',
    livenessVideo: 'Liveness video',
  };
  return map[t] ?? (t || '—');
}

function formatPercent(score: unknown): string {
  const n = Number(score);
  if (!Number.isFinite(n)) return '—';
  if (n <= 1) return `${Math.round(n * 100)}%`;
  return `${Math.round(n)}%`;
}

function formatScore(score: unknown): string {
  const n = Number(score);
  if (!Number.isFinite(n)) return '—';
  return n <= 1 ? n.toFixed(2) : String(n);
}

function httpAccessLabel(path: string, method?: string): string {
  const exact = HTTP_PATH_LABELS[path];
  if (exact) return exact;
  if (path.startsWith('/identities/') && path.includes('/artifacts')) return 'Identity artifact API call';
  if (path.startsWith('/identities/')) return 'Identity API call';
  if (path.startsWith('/audit-logs')) return 'Audit log accessed';
  const m = String(method ?? 'GET').toUpperCase();
  return `${m} ${path}`;
}

export function formatAuditSummary(action: string | undefined, details: Record<string, unknown> = {}, row?: AuditRowLike): string {
  const a = String(action ?? '');
  const identityId = getIdentityId({ details, path: row?.path });

  if (a === 'HTTP_ACCESS' && row) {
    return httpAccessLabel(row.path ?? '', row.method);
  }

  switch (a) {
    case 'IDENTITY_CREATED':
      return 'New verification application created.';
    case 'IDENTITY_DELETED':
      return 'Application record deleted.';
    case 'IDENTITY_STATUS_CHANGED': {
      const oldS = formatStatus(details.oldStatus);
      const newS = formatStatus(details.newStatus);
      const reason = details.reason ? ` — ${String(details.reason)}` : '';
      return `Status: ${oldS} → ${newS}${reason}`;
    }
    case 'IDENTITY_ARTIFACT_UPLOADED': {
      const kind = formatArtifactType(details.type);
      return `${kind} saved for review.`;
    }
    case 'IDENTITY_EVALUATION_UPDATED': {
      const parts: string[] = [];
      if (details.ocrScore != null) parts.push(`OCR ${formatScore(details.ocrScore)}`);
      if (details.faceScore != null) parts.push(`Face ${formatScore(details.faceScore)}`);
      if (details.livenessScore != null) parts.push(`Liveness ${formatScore(details.livenessScore)}`);
      const decision = details.decision ? ` · ${formatStatus(details.decision)}` : '';
      return parts.length ? `Scores recorded: ${parts.join(' · ')}${decision}` : `Verification data updated${decision}`;
    }
    case 'FACE_MATCH_RUN': {
      if (details.ok === false) {
        const reason = String(details.reason ?? details.recapture ?? 'failed');
        const labels: Record<string, string> = {
          NO_FACE_IN_DOCUMENT: 'No face on ID document',
          NO_FACE_IN_SELFIE: 'No face in selfie',
        };
        return labels[reason] ?? `Face match failed (${reason.replace(/_/g, ' ').toLowerCase()})`;
      }
      const pct = details.matchPercent != null ? `${details.matchPercent}%` : formatPercent(details.score);
      return details.match === true ? `Face match passed (${pct})` : `Face match below threshold (${pct})`;
    }
    default:
      return identityId ? `Activity on application ${shortenId(identityId, 8)}` : 'Activity recorded';
  }
}

export type AuditDetailField = { label: string; value: string; mono?: boolean };

export function formatAuditDetailFields(
  action: string | undefined,
  details: Record<string, unknown> = {},
  row?: AuditRowLike,
): AuditDetailField[] {
  const a = String(action ?? '');
  const fields: AuditDetailField[] = [];

  if (a === 'HTTP_ACCESS' && row) {
    fields.push({ label: 'Method', value: String(row.method ?? 'GET').toUpperCase() });
    if (row.path) fields.push({ label: 'Endpoint', value: row.path, mono: true });
    return fields;
  }

  switch (a) {
    case 'IDENTITY_STATUS_CHANGED':
      if (details.oldStatus != null) fields.push({ label: 'From', value: formatStatus(details.oldStatus) });
      if (details.newStatus != null) fields.push({ label: 'To', value: formatStatus(details.newStatus) });
      if (details.rulesVersion) fields.push({ label: 'Rules', value: String(details.rulesVersion) });
      break;
    case 'IDENTITY_ARTIFACT_UPLOADED':
      fields.push({ label: 'Type', value: formatArtifactType(details.type) });
      break;
    case 'IDENTITY_EVALUATION_UPDATED':
      if (details.ocrScore != null) fields.push({ label: 'OCR', value: formatScore(details.ocrScore) });
      if (details.faceScore != null) fields.push({ label: 'Face', value: formatScore(details.faceScore) });
      if (details.livenessScore != null) fields.push({ label: 'Liveness', value: formatScore(details.livenessScore) });
      if (details.decision) fields.push({ label: 'Decision', value: formatStatus(details.decision) });
      break;
    case 'FACE_MATCH_RUN':
      if (details.matchPercent != null) fields.push({ label: 'Match', value: `${details.matchPercent}%` });
      if (details.match != null) fields.push({ label: 'Result', value: details.match ? 'Pass' : 'Fail' });
      break;
    default:
      break;
  }

  return fields;
}

export function normalizeAuditRow(row: AuditRowLike): NormalizedAuditEvent {
  const eventKey = resolveEventKey(row);
  const meta = getActionMeta(eventKey);
  const details = (row.details ?? {}) as Record<string, unknown>;
  const identityId = getIdentityId(row);

  return {
    eventKey,
    label: meta.label,
    category: meta.category,
    summary: formatAuditSummary(eventKey, details, row),
    fields: formatAuditDetailFields(eventKey, details, row),
    actorId: resolveActorId(row),
    identityId,
    timestamp: row.timestamp,
    path: row.path,
    rawAction: row.action,
  };
}

export function formatActorLabel(actorId: string | null | undefined): string {
  if (!actorId) return 'System';
  return shortenId(actorId, 10);
}

export function relativeTime(iso?: string): string {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const diff = Date.now() - t;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 48) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 14) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

export type AuditAnalytics = {
  total: number;
  last24h: number;
  byCategory: Record<AuditCategory, number>;
  byEventKey: Record<string, number>;
};

export function computeAuditAnalytics(rows: AuditRowLike[]): AuditAnalytics {
  const byCategory: Record<AuditCategory, number> = {
    lifecycle: 0,
    status: 0,
    verification: 0,
    document: 0,
    access: 0,
    other: 0,
  };
  const byEventKey: Record<string, number> = {};
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let last24h = 0;

  for (const row of rows) {
    const n = normalizeAuditRow(row);
    byCategory[n.category] = (byCategory[n.category] ?? 0) + 1;
    byEventKey[n.eventKey] = (byEventKey[n.eventKey] ?? 0) + 1;
    const ts = new Date(row.timestamp ?? 0).getTime();
    if (!Number.isNaN(ts) && ts >= cutoff) last24h += 1;
  }

  return { total: rows.length, last24h, byCategory, byEventKey };
}

export function rowMatchesQuickFilter(row: AuditRowLike, filterId: string): boolean {
  if (filterId === 'all') return true;
  const chip = AUDIT_QUICK_FILTERS.find((f) => f.id === filterId);
  if (!chip?.category) return true;
  return normalizeAuditRow(row).category === chip.category;
}

export function rowSearchBlob(row: AuditRowLike): string {
  const n = normalizeAuditRow(row);
  return [
    n.eventKey,
    n.label,
    n.summary,
    n.path,
    n.identityId,
    n.actorId,
    JSON.stringify(row.details ?? {}),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}
