type ToastProps = {
  type: 'success' | 'error' | 'info';
  message: string;
  onClose?: () => void;
};

export function Toast({ type, message, onClose }: ToastProps) {
  const base =
    'flex items-start gap-3 rounded-2xl border px-3 py-2 text-sm shadow-soft sm:px-4 sm:py-2.5';

  const styles: Record<ToastProps['type'], string> = {
    success: 'border-emerald-400 bg-emerald-50 text-emerald-900',
    error: 'border-rose-400 bg-rose-50 text-rose-900',
    info: 'border-sky-400 bg-sky-50 text-sky-900',
  };

  const label: Record<ToastProps['type'], string> = {
    success: 'Success',
    error: 'Error',
    info: 'Info',
  };

  return (
    <div className={`${base} ${styles[type]}`} role="status" aria-live="polite">
      <div className="mt-[2px] text-xs">●</div>
      <div className="flex-1 space-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
          {label[type]}
        </p>
        <p>{message}</p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="ml-2 rounded-full px-2 py-1 text-[11px] font-medium hover:bg-white/10"
        >
          Close
        </button>
      )}
    </div>
  );
}

