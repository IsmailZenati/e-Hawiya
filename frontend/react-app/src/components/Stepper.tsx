type Step = {
  id: string;
  label: string;
};

type StepperProps = {
  steps: Step[];
  currentIndex: number; // 0-based
};

export function Stepper({ steps, currentIndex }: StepperProps) {
  const total = steps.length;
  const progress = ((currentIndex + 1) / total) * 100;

  return (
    <div className="rounded-2xl border border-navy/10 bg-white p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between text-xs font-medium text-slate-600 sm:text-sm">
        <span className="uppercase tracking-wide text-slate-600">Verification steps</span>
        <span>
          Step <span className="font-semibold text-slate-900">{currentIndex + 1}</span> of{' '}
          <span className="font-semibold text-slate-900">{total}</span>
        </span>
      </div>
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-700 sm:text-sm">
        {steps.map((step, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          return (
            <div key={step.id} className="flex flex-1 items-center gap-2">
              <div
                className={[
                  'flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold',
                  isCurrent
                    ? 'border-brand bg-brand text-white'
                    : isDone
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-500',
                ].join(' ')}
                aria-current={isCurrent ? 'step' : undefined}
              >
                {idx + 1}
              </div>
              <span
                className={[
                  'hidden truncate text-xs sm:inline',
                  isCurrent ? 'font-semibold text-navy' : isDone ? 'text-slate-700' : 'text-slate-600',
                ].join(' ')}
              >
                {step.label}
              </span>
              {idx < total - 1 && (
                <div className="hidden h-px flex-1 bg-slate-200 sm:block" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-brand transition-all"
          style={{ width: `${progress}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

