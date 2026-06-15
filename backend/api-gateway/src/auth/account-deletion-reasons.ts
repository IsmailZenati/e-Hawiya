export const ACCOUNT_DELETION_PRESET_LABELS: Record<string, string> = {
  no_longer_needed: 'I no longer need a digital identity',
  privacy: 'Privacy concerns',
  duplicate: 'Duplicate or unwanted account',
  wrong_info: 'Incorrect information on my application',
  security: 'Security concern with my account',
  other: 'Other',
};

export function buildAccountDeletionReason(presetId: string, message?: string): string {
  const preset = ACCOUNT_DELETION_PRESET_LABELS[presetId];
  if (!preset) {
    throw new Error('Invalid deletion reason');
  }
  const note = message?.trim() ?? '';
  if (presetId === 'other') {
    if (!note) throw new Error('Message required for Other');
    return note;
  }
  return note ? `${preset} — ${note}` : preset;
}
