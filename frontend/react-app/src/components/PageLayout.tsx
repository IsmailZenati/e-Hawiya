import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';

type PageLayoutProps = {
  title?: string;
  children: ReactNode;
};

export function PageLayout({ title, children }: PageLayoutProps) {
  return (
    <div className="min-h-screen bg-surface text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand text-sm font-semibold shadow-soft">
              eH
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-wide text-slate-50">
                e-Hawiya
              </span>
              <span className="text-xs text-slate-400">
                Digital Identity Platform (Sandbox)
              </span>
            </div>
          </div>
          <nav className="hidden items-center gap-4 text-sm font-medium text-slate-300 md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                [
                  'rounded-full px-3 py-1 transition-colors',
                  isActive ? 'bg-brand text-white' : 'hover:bg-slate-800',
                ].join(' ')
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/verify"
              className={({ isActive }) =>
                [
                  'rounded-full px-3 py-1 transition-colors',
                  isActive ? 'bg-brand text-white' : 'hover:bg-slate-800',
                ].join(' ')
              }
            >
              Verify Identity
            </NavLink>
            <NavLink
              to="/results"
              className={({ isActive }) =>
                [
                  'rounded-full px-3 py-1 transition-colors',
                  isActive ? 'bg-brand text-white' : 'hover:bg-slate-800',
                ].join(' ')
              }
            >
              Results
            </NavLink>
            <NavLink
              to="/login"
              className={({ isActive }) =>
                [
                  'rounded-full px-3 py-1 transition-colors',
                  isActive ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-800',
                ].join(' ')
              }
            >
              Login
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {title && (
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
                {title}
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Secure, step-by-step identity verification for e-government services.
              </p>
            </div>
          )}
          {children}
        </div>
      </main>

      <footer className="border-t border-slate-800 bg-surface/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} e-Hawiya (demo). Not for production use.</p>
          <p className="text-[11px]">
            Stub AI services only. Do not upload real government IDs or personal data.
          </p>
        </div>
      </footer>
    </div>
  );
}

