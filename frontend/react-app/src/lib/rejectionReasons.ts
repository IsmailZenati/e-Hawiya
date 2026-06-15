export type RejectionPreset = {
  id: string;
  label: string;
};

export const REJECTION_REASON_PRESETS: RejectionPreset[] = [
  { id: 'document_quality', label: 'Document unreadable or poor quality' },
  { id: 'face_mismatch', label: 'Face does not match ID photo' },
  { id: 'liveness_failed', label: 'Liveness check failed or suspected spoof' },
  { id: 'ocr_mismatch', label: 'Extracted data does not match application' },
  { id: 'suspected_fraud', label: 'Suspected forged or fraudulent documents' },
  { id: 'incomplete', label: 'Incomplete application or missing artifacts' },
  { id: 'other', label: 'Other (specify in notes)' },
];

export function buildRejectionReason(presetId: string, customNote: string): string | null {
  const preset = REJECTION_REASON_PRESETS.find((p) => p.id === presetId);
  if (!preset) return null;

  const note = customNote.trim();
  if (preset.id === 'other') {
    return note || null;
  }
  if (note) {
    return `${preset.label} — ${note}`;
  }
  return preset.label;
}
