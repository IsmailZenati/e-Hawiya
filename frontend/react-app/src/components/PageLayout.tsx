import { NavLink, Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { SecondaryButton } from './Buttons';

type PageLayoutProps = {
  title?: string;
  children: ReactNode;
};

export function PageLayout({ title, children }: PageLayoutProps) {
  const { isAuthenticated, user, logout, hasRole } = useAuth();
  const isStaff = hasRole(['admin', 'operator', 'auditor']);

  return (
    <div className="min-h-screen bg-surface text-slate-900 flex flex-col">
      <header className="border-b border-navy/10 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand text-sm font-semibold text-white shadow-soft">
              eH
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-wide text-navy">
                e-Hawiya
              </span>
              <span className="text-xs text-slate-500">
                Official Digital Identity Platform
              </span>
            </div>
          </div>
          <nav className="hidden items-center gap-4 text-sm font-medium text-slate-700 md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                [
                  'rounded-full px-3 py-1 transition-colors',
                  isActive ? 'bg-brand text-white' : 'hover:bg-slate-100',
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
                  isActive ? 'bg-brand text-white' : 'hover:bg-slate-100',
                ].join(' ')
              }
            >
              Start verification
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink
                  to="/results"
                  className={({ isActive }) =>
                    [
                      'rounded-full px-3 py-1 transition-colors',
                      isActive ? 'bg-brand text-white' : 'hover:bg-slate-100',
                    ].join(' ')
                  }
                >
                  Results
                </NavLink>
                {isStaff && (
                  <NavLink
                    to="/staff"
                    className={({ isActive }) =>
                      [
                        'rounded-full px-3 py-1 transition-colors',
                        isActive ? 'bg-brand text-white' : 'hover:bg-slate-100',
                      ].join(' ')
                    }
                  >
                    Staff
                  </NavLink>
                )}
                {hasRole('admin') && (
                  <NavLink
                    to="/users"
                    className={({ isActive }) =>
                      [
                        'rounded-full px-3 py-1 transition-colors',
                        isActive ? 'bg-brand text-white' : 'hover:bg-slate-100',
                      ].join(' ')
                    }
                  >
                    Admin
                  </NavLink>
                )}
              </>
            )}
            <div className="ml-4 flex items-center gap-3">
              {isAuthenticated ? (
                <>
                  <span className="text-xs text-slate-500">
                    {user?.email} ({user?.roles?.join(', ') || 'user'})
                  </span>
                  <SecondaryButton
                    type="button"
                    onClick={logout}
                    className="text-xs"
                  >
                    Logout
                  </SecondaryButton>
                </>
              ) : (
                <Link to="/login">
                  <SecondaryButton type="button" className="text-xs">
                    Login
                  </SecondaryButton>
                </Link>
              )}
            </div>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {title && (
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-navy sm:text-2xl">
                {title}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Secure, step-by-step identity verification for citizens and trusted operators.
              </p>
            </div>
          )}
          {children}
        </div>
      </main>

      <footer className="border-t border-navy/10 bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} e-Hawiya. All rights reserved.</p>
          <p className="text-[11px]">
            Secure digital identity for accessing government and financial services.
          </p>
        </div>
      </footer>
    </div>
  );
}

