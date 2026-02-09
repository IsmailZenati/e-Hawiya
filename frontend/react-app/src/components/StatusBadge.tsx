type StatusKind = 'success' | 'error' | 'warning' | 'info';

type StatusBadgeProps = {
  kind: StatusKind;
  label: string;
};

export function StatusBadge({ kind, label }: StatusBadgeProps) {
  const base = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium';

  const styles: Record<StatusKind, string> = {
    success: 'bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/40',
    error: 'bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/40',
    warning: 'bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/40',
    info: 'bg-sky-500/10 text-sky-300 ring-1 ring-sky-500/40',
  };

  const icon: Record<StatusKind, string> = {
    success: '●',
    error: '●',
    warning: '●',
    info: '●',
  };

  return (
    <span className={`${base} ${styles[kind]}`}>
      <span className="text-[9px]">{icon[kind]}</span>
      {label}
    </span>
  );
}

