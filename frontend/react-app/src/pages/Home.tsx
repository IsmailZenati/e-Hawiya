import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';
import { useAuth } from '../contexts/AuthContext';

export function Home() {
  const { hasRole, user, isAuthenticated } = useAuth();
  const canVerify = true; // Any visitor can start the verification flow
  const isAdmin = hasRole('admin');

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[3fr,2fr]">
        {/* Hero / main content */}
        <section className="space-y-5 rounded-2xl border border-navy/10 bg-surface-alt p-6 shadow-soft sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Official digital identity
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
            One secure identity for all your online public services
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Use your e-Hawiya digital identity to access government portals and trusted online services,
            confirm who you are, and sign important documents electronically – from your mobile.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {canVerify && (
              <Link to="/verify">
                <PrimaryButton>Start identity verification</PrimaryButton>
              </Link>
            )}
            {isAuthenticated && (
              <Link to="/results">
                <SecondaryButton>View my last verification</SecondaryButton>
              </Link>
            )}
            {isAdmin && (
              <Link to="/users">
                <SecondaryButton>Manage users</SecondaryButton>
              </Link>
            )}
          </div>

          {user && (
            <div className="mt-4 inline-flex items-center gap-3 rounded-2xl border border-navy/10 bg-white px-4 py-3 text-xs text-slate-600">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-navy text-[11px] font-semibold text-white">
                ID
              </div>
              <div className="space-y-0.5">
                <p className="font-semibold text-slate-800">
                  {user.email}
                </p>
                <p className="text-[11px] uppercase tracking-wide text-slate-500">
                  {user.roles?.join(', ') || 'user'}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Supporting / system info */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-navy/10 bg-navy text-slate-50 p-5 shadow-soft sm:p-6">
            <h3 className="text-sm font-semibold">Secure access for operators & administrators</h3>
            <p className="mt-2 text-xs text-slate-200">
              Authorized operators and auditors can log in to review, process, and audit identity
              verifications performed by citizens.
            </p>
            {isAuthenticated ? (
              <p className="mt-3 text-xs text-slate-200">
                Signed in as <span className="font-semibold">{user?.email}</span>.
              </p>
            ) : (
              <p className="mt-3 text-xs text-slate-200">
                If you are an authorized operator or administrator, use the Login button in the header to
                access your workspace.
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-navy/10 bg-surface-alt p-4 text-xs text-slate-600 shadow-soft">
            <p className="font-semibold text-navy">Platform overview</p>
            <p className="mt-1">
              e-Hawiya combines document verification, face recognition, liveness detection, and a decision
              engine to provide a secure, reusable digital identity.
            </p>
          </div>
        </section>
      </div>

      {/* Benefits section */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold text-navy">
            Benefits of using the Digital Identity on Mobile
          </h3>
          <div className="h-px flex-1 bg-gradient-to-r from-accent to-transparent" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2 rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              Unified identity
            </p>
            <p className="text-sm text-slate-700">
              A single access method to government portals and online services, allowing service providers
              to easily identify you and verify your identity.
            </p>
          </div>
          <div className="space-y-2 rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              Secure and protected
            </p>
            <p className="text-sm text-slate-700">
              Your digital identity is securely stored and can be linked to your personal phone number or
              device. It can only be used by entering your digital identifier, personal PIN, and a one-time
              verification code sent for each login or electronic signature.
            </p>
          </div>
          <div className="space-y-2 rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              Trusted transactions
            </p>
            <p className="text-sm text-slate-700">
              Your digital identity allows you to electronically sign documents using your authentication
              certificate, ensuring trust and integrity in your digital transactions.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

