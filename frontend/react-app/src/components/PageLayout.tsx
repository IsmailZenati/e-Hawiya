import type { ReactNode } from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';

type PageLayoutProps = {
  title?: string;
  subtitle?: string;
  /** Use a narrower content column (e.g. login) */
  narrow?: boolean;
  children: ReactNode;
};

export function PageLayout({ title, subtitle, narrow, children }: PageLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-slate-900">
      <SiteHeader />

      <main className="flex-1">
        <div
          className={[
            'mx-auto flex flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-10',
            narrow ? 'max-w-lg' : 'max-w-6xl',
          ].join(' ')}
        >
          {title && (
            <header className="page-header">
              <h1 className="page-title">{title}</h1>
              <p className="page-subtitle">
                {subtitle ??
                  'Secure, step-by-step identity verification for citizens and trusted operators.'}
              </p>
            </header>
          )}
          {children}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
