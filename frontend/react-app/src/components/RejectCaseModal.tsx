import { useEffect, useId, useState } from 'react';
import { PrimaryButton, SecondaryButton } from './Buttons';
import {
  REJECTION_REASON_PRESETS,
  buildRejectionReason,
} from '../lib/rejectionReasons';

type RejectCaseModalProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
  submitting?: boolean;
  caseLabel?: string;
};

export function RejectCaseModal({
  open,
  onClose,
  onConfirm,
  submitting = false,
  caseLabel,
}: RejectCaseModalProps) {
  const titleId = useId();
  const [presetId, setPresetId] = useState(REJECTION_REASON_PRESETS[0].id);
  const [customNote, setCustomNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPresetId(REJECTION_REASON_PRESETS[0].id);
    setCustomNote('');
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, submitting]);

  if (!open) return null;

  const isOther = presetId === 'other';

  const handleSubmit = async () => {
    const reason = buildRejectionReason(presetId, customNote);
    if (!reason) {
      setError(isOther ? 'Please describe the rejection reason.' : 'Select a reason.');
      return;
    }
    setError(null);
    await onConfirm(reason);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="absolute inset-0 bg-navy/40 backdrop-blur-[2px]" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-navy">
          Reject verification case
        </h2>
        {caseLabel && (
          <p className="mt-1 text-sm text-slate-600">
            Case: <span className="font-medium text-slate-900">{caseLabel}</span>
          </p>
        )}
        <p className="mt-2 text-sm text-slate-600">
          Choose a reason. The applicant may receive this in their notification email.
        </p>

        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Rejection reason</legend>
          {REJECTION_REASON_PRESETS.map((preset) => {
            const selected = presetId === preset.id;
            return (
              <label
                key={preset.id}
                className={[
                  'flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm transition',
                  selected
                    ? 'border-rose-300 bg-rose-50/80 ring-1 ring-rose-200'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name="rejection-preset"
                  value={preset.id}
                  checked={selected}
                  onChange={() => {
                    setPresetId(preset.id);
                    setError(null);
                  }}
                  className="mt-0.5 h-4 w-4 border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className="text-slate-800">{preset.label}</span>
              </label>
            );
          })}
        </fieldset>

        <div className="mt-4 space-y-1.5">
          <label htmlFor="rejection-note" className="text-sm font-medium text-slate-900">
            {isOther ? 'Details (required)' : 'Additional note (optional)'}
          </label>
          <textarea
            id="rejection-note"
            rows={3}
            value={customNote}
            onChange={(e) => {
              setCustomNote(e.target.value);
              setError(null);
            }}
            placeholder={
              isOther
                ? 'Describe why this case is rejected…'
                : 'Add context for the applicant or audit trail…'
            }
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
          />
        </div>

        {error && (
          <p className="mt-3 text-sm font-medium text-rose-700" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <SecondaryButton type="button" disabled={submitting} onClick={onClose}>
            Cancel
          </SecondaryButton>
          <PrimaryButton
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit()}
            className="!bg-rose-600 hover:!bg-rose-700 focus-visible:!ring-rose-500"
          >
            {submitting ? 'Rejecting…' : 'Confirm rejection'}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
