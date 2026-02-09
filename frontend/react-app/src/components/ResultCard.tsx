import type { ReactNode } from 'react';

type ResultCardProps = {
  title: string;
  badge?: ReactNode;
  children: ReactNode;
};

export function ResultCard({ title, badge, children }: ResultCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft sm:p-5">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 sm:text-base">{title}</h2>
        {badge}
      </header>
      <div className="space-y-2 text-sm text-slate-800">{children}</div>
    </section>
  );
}

