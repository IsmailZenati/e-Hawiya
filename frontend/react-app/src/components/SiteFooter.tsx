import { Link } from 'react-router-dom';
import { Logo } from './Logo';

const FOOTER_LINKS = {
  services: [
    { label: 'Home', to: '/' },
    { label: 'Start verification', to: '/verify' },
    { label: 'My results', to: '/results' },
    { label: 'Sign in', to: '/login' },
  ],
  support: [
    { label: 'Help centre', to: '/help' },
    { label: 'Privacy & data protection', to: '/privacy' },
    { label: 'Terms of use', to: '/terms' },
    { label: 'Accessibility', to: '/accessibility' },
  ],
} as const;

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-navy/15 bg-navy text-slate-200">
      <div className="gov-accent-strip" aria-hidden />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4 lg:col-span-2">
            <Logo size="md" inverted />
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              e-Hawiya is Tunisia&apos;s official digital identity platform. Verify your identity once,
              then use your secure credentials to access government portals and trusted online services.
            </p>
            <p className="text-xs text-slate-400">
              Demo / academic environment — not production government infrastructure.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Services</h3>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_LINKS.services.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="text-sm text-slate-300 transition hover:text-white no-underline hover:no-underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Information
            </h3>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_LINKS.support.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="text-sm text-slate-300 transition hover:text-white no-underline hover:no-underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} e-Hawiya. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <span>Secured with encryption in transit</span>
            <span>·</span>
            <span>ISO-aligned identity verification pipeline</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
