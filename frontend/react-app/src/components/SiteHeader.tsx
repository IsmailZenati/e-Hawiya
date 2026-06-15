import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAccountSummary } from '../hooks/useAccountSummary';
import { Logo } from './Logo';
import { SecondaryButton } from './Buttons';

function navLinkClass(isActive: boolean) {
  return [
    'block rounded-lg px-3 py-2 text-sm font-medium transition-colors md:inline-block md:rounded-full md:px-3 md:py-1.5',
    isActive ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-100 md:text-slate-700',
  ].join(' ');
}

export function SiteHeader() {
  const { isAuthenticated, user, logout, hasRole } = useAuth();
  const isStaff = hasRole(['admin', 'operator', 'auditor', 'logger']);
  const [menuOpen, setMenuOpen] = useState(false);
  const { summary } = useAccountSummary(isAuthenticated && !isStaff);
  const showVerificationNav = !isStaff && !summary?.blocksVerification;

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-navy/10 bg-white shadow-sm relative">
      <div className="gov-accent-strip" aria-hidden />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0 no-underline hover:no-underline" onClick={closeMenu}>
          <Logo size="md" />
        </Link>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="sr-only">{menuOpen ? 'Close menu' : 'Open menu'}</span>
          {menuOpen ? (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>

        <nav
          id="site-nav"
          className={[
            'absolute left-0 right-0 top-full border-b border-slate-200 bg-white px-4 py-4 shadow-lg md:static md:flex md:flex-1 md:items-center md:justify-end md:gap-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none',
            menuOpen ? 'block' : 'hidden md:flex',
          ].join(' ')}
        >
          <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-1">
            <NavLink to="/" end className={({ isActive }) => navLinkClass(isActive)} onClick={closeMenu}>
              Home
            </NavLink>
            {!isStaff && showVerificationNav && (
              <NavLink to="/verify" className={({ isActive }) => navLinkClass(isActive)} onClick={closeMenu}>
                Verification
              </NavLink>
            )}
            {isAuthenticated && !isStaff && (
              <NavLink to="/results" className={({ isActive }) => navLinkClass(isActive)} onClick={closeMenu}>
                Results
              </NavLink>
            )}
            {isAuthenticated && !isStaff && (
              <NavLink to="/account" className={({ isActive }) => navLinkClass(isActive)} onClick={closeMenu}>
                Account
              </NavLink>
            )}
            {isAuthenticated && isStaff && (
              <NavLink to="/staff" className={({ isActive }) => navLinkClass(isActive)} onClick={closeMenu}>
                Staff
              </NavLink>
            )}
            {hasRole('admin') && (
              <NavLink to="/users" className={({ isActive }) => navLinkClass(isActive)} onClick={closeMenu}>
                Admin
              </NavLink>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 md:mt-0 md:ml-4 md:flex-row md:items-center md:border-0 md:pt-0">
            {isAuthenticated ? (
              <>
                <span className="truncate text-xs text-slate-500 md:max-w-[180px]">
                  {user?.email}
                </span>
                <SecondaryButton
                  type="button"
                  onClick={() => {
                    closeMenu();
                    logout();
                  }}
                  className="w-full text-xs md:w-auto"
                >
                  Logout
                </SecondaryButton>
              </>
            ) : (
              <Link to="/login" className="no-underline hover:no-underline" onClick={closeMenu}>
                <SecondaryButton type="button" className="w-full text-xs md:w-auto">
                  Sign in
                </SecondaryButton>
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
