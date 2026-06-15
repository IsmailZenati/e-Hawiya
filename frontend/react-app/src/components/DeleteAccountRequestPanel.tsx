import { FormEvent, useState } from 'react';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { Toast } from '../components/Toast';
import {
  ACCOUNT_DELETION_REASONS,
  buildDeletionReason,
} from '../lib/deletionReasons';
import { getErrorMessage, submitAccountDeletionRequest } from '../api';

type Props = {
  deletionRequestPending: boolean;
  onSubmitted: () => void;
};

export function DeleteAccountRequestPanel({ deletionRequestPending, onSubmitted }: Props) {
  const [reasonPreset, setReasonPreset] = useState('');
  const [message, setMessage] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const reason = buildDeletionReason(reasonPreset, message);
    if (!reason) {
      setToast({
        type: 'error',
        msg:
          reasonPreset === 'other'
            ? 'Please describe your reason when selecting Other.'
            : 'Please select a reason for your deletion request.',
      });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const res = await submitAccountDeletionRequest({
        reasonPreset,
        message: message.trim() || undefined,
      });
      setToast({ type: 'success', msg: res.message });
      setFormOpen(false);
      setReasonPreset('');
      setMessage('');
      onSubmitted();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const closeForm = () => {
    if (submitting) return;
    setFormOpen(false);
    setReasonPreset('');
    setMessage('');
  };

  return (
    <section className="rounded-2xl border border-rose-200/60 bg-white p-6 shadow-card">
      {toast && (
        <div className="mb-4">
          <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />
        </div>
      )}
      <h3 className="text-lg font-semibold text-navy">Request account deletion</h3>
      <p className="mt-1 text-sm text-slate-600">
        Submit a request to remove your Mobile ID account. Our team will review it and confirm by
        email. This does not delete your account immediately.
      </p>

      {deletionRequestPending ? (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          You already have a pending deletion request. If you need to update it, contact support.
        </p>
      ) : (
        <>
          {!formOpen ? (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 sm:w-auto"
            >
              Request account deletion
            </button>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="mt-4 space-y-4 rounded-xl border border-rose-100 bg-rose-50/40 p-4"
            >
              <p className="text-sm font-medium text-slate-800">Tell us why you want to delete your account</p>

              <div className="space-y-1.5">
                <label htmlFor="deletion-reason" className="input-label">
                  Reason
                </label>
                <select
                  id="deletion-reason"
                  required
                  value={reasonPreset}
                  onChange={(e) => setReasonPreset(e.target.value)}
                  className="input-field bg-white"
                >
                  <option value="">Select a reason…</option>
                  {ACCOUNT_DELETION_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="deletion-message" className="input-label">
                  Message {reasonPreset === 'other' ? '(required)' : '(optional)'}
                </label>
                <textarea
                  id="deletion-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="input-field resize-y bg-white"
                  placeholder="Add any details that may help us process your request…"
                  maxLength={500}
                />
                <p className="text-xs text-slate-500">{message.length}/500 characters</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <PrimaryButton type="submit" disabled={submitting || !reasonPreset}>
                  {submitting ? 'Submitting…' : 'Submit deletion request'}
                </PrimaryButton>
                <SecondaryButton type="button" disabled={submitting} onClick={closeForm}>
                  Cancel
                </SecondaryButton>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
