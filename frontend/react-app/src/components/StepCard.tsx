import type { ReactNode } from 'react';

type StepCardProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function StepCard({ title, subtitle, children }: StepCardProps) {
  return (
    <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-soft sm:p-6">
      <header className="mb-4 space-y-1">
        <h2 className="text-base font-semibold text-navy sm:text-lg">{title}</h2>
        {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

