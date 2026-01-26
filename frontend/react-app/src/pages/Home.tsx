import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../components/Buttons';

export function Home() {
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr,1.2fr]">
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-surface-alt/70 p-5 shadow-soft sm:p-6">
        <h2 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
          e-Hawiya – Digital identity verification
        </h2>
        <p className="text-sm text-slate-300">
          Run a full identity verification flow using document OCR, face matching, liveness, and a decision
          engine. All AI services are stubbed for now, so you can explore the UX safely without real data.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/verify">
            <PrimaryButton>Start verification</PrimaryButton>
          </Link>
          <Link to="/results">
            <SecondaryButton>View last results</SecondaryButton>
          </Link>
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
          <li className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Step-by-step
            </p>
            <p className="mt-1 text-sm">
              Guided 5-step flow: identity, CIN upload, selfie, liveness, and review &amp; submit.
            </p>
          </li>
          <li className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Safe sandbox
            </p>
            <p className="mt-1 text-sm">
              Uses stub services only. Please do not upload real passports, ID cards, or sensitive data.
            </p>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-surface-alt/70 p-4 shadow-soft sm:p-5">
          <h3 className="text-sm font-semibold text-slate-50">Connected services (local)</h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-300">
            <li className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2">
              <span>Identity service</span>
              <span className="font-mono text-[11px] text-slate-400">http://localhost:3001</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2">
              <span>OCR service</span>
              <span className="font-mono text-[11px] text-slate-400">http://localhost:8003</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2">
              <span>Face service</span>
              <span className="font-mono text-[11px] text-slate-400">http://localhost:8004</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2">
              <span>Liveness service</span>
              <span className="font-mono text-[11px] text-slate-400">http://localhost:8005</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2">
              <span>Decision engine</span>
              <span className="font-mono text-[11px] text-slate-400">http://localhost:8000</span>
            </li>
          </ul>
          <p className="mt-3 text-[11px] text-slate-500">
            Ensure all services are running (e.g. <code>npm run dev:services</code>) before starting a flow.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-surface-alt/70 p-4 text-xs text-slate-400 shadow-soft">
          <p className="font-semibold text-slate-300">Security note</p>
          <p className="mt-1">
            This UI is for demonstration and student project purposes only. In production, you would see
            consent text, privacy notices, captcha, and additional rate limiting here.
          </p>
        </div>
      </section>
    </div>
  );
}

