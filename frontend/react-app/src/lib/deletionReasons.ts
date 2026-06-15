export type DeletionReasonPreset = {
  id: string;
  label: string;
};

export const ACCOUNT_DELETION_REASONS: DeletionReasonPreset[] = [
  { id: 'no_longer_needed', label: 'I no longer need a digital identity' },
  { id: 'privacy', label: 'Privacy concerns' },
  { id: 'duplicate', label: 'Duplicate or unwanted account' },
  { id: 'wrong_info', label: 'Incorrect information on my application' },
  { id: 'security', label: 'Security concern with my account' },
  { id: 'other', label: 'Other' },
];

export function buildDeletionReason(presetId: string, customMessage: string): string | null {
  const preset = ACCOUNT_DELETION_REASONS.find((p) => p.id === presetId);
  if (!preset) return null;
  const note = customMessage.trim();
  if (preset.id === 'other') {
    return note || null;
  }
  if (note) {
    return `${preset.label} — ${note}`;
  }
  return preset.label;
}
