export const VERIFICATION_BLOCKED_STATUSES = [
  'AUTO_APPROVED',
  'APPROVED_AFTER_REVIEW',
  'MANUAL_REVIEW',
] as const;

export type CitizenIdentityStatus = string;

export function blocksVerification(status: CitizenIdentityStatus | undefined | null): boolean {
  if (!status) return false;
  return (VERIFICATION_BLOCKED_STATUSES as readonly string[]).includes(status.toUpperCase());
}

export function isApprovedStatus(status: CitizenIdentityStatus | undefined | null): boolean {
  if (!status) return false;
  const s = status.toUpperCase();
  return s === 'AUTO_APPROVED' || s === 'APPROVED_AFTER_REVIEW';
}

export function statusLabel(status: CitizenIdentityStatus | undefined | null): string {
  if (!status) return 'Unknown';
  switch (status.toUpperCase()) {
    case 'AUTO_APPROVED':
      return 'Approved';
    case 'APPROVED_AFTER_REVIEW':
      return 'Approved';
    case 'MANUAL_REVIEW':
      return 'Under review';
    case 'PENDING':
      return 'In progress';
    case 'AUTO_REJECTED':
    case 'REJECTED_AFTER_REVIEW':
      return 'Not approved';
    default:
      return status.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function statusTone(
  status: CitizenIdentityStatus | undefined | null,
): 'success' | 'warning' | 'danger' | 'neutral' {
  if (!status) return 'neutral';
  const s = status.toUpperCase();
  if (s === 'AUTO_APPROVED' || s === 'APPROVED_AFTER_REVIEW') return 'success';
  if (s === 'MANUAL_REVIEW' || s === 'PENDING') return 'warning';
  if (s.includes('REJECT')) return 'danger';
  return 'neutral';
}
