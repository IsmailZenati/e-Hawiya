import { Link, Navigate } from 'react-router-dom';
import { SecondaryButton } from '../../components/Buttons';
import { INFO_PAGES, type InfoPageId } from './infoContent';

type InfoPageProps = {
  page: InfoPageId;
};

export function InfoPage({ page }: InfoPageProps) {
  const content = INFO_PAGES[page];
  if (!content) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand no-underline hover:underline"
        >
          ← Back to home
        </Link>
      </nav>

      <article className="rounded-2xl border border-slate-200/80 bg-white shadow-card">
        <header className="border-b border-slate-100 px-6 py-8 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Information</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
            {content.title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {content.subtitle}
          </p>
        </header>

        <div className="space-y-8 px-6 py-8 sm:px-8">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-semibold text-navy">{section.title}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-slate-600">
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
                  {section.bullets.map((item) => (
                    <li key={item.slice(0, 48)}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {content.relatedLinks && content.relatedLinks.length > 0 && (
          <footer className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-5 sm:px-8">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Related
            </span>
            {content.relatedLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-navy no-underline transition hover:border-brand/30 hover:text-brand"
              >
                {link.label}
              </Link>
            ))}
          </footer>
        )}
      </article>

      <div className="flex flex-wrap gap-3">
        <SecondaryButton type="button" onClick={() => window.history.back()}>
          Go back
        </SecondaryButton>
        <Link
          to="/verify"
          className="inline-flex items-center justify-center rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm no-underline transition hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          Start verification
        </Link>
      </div>
    </div>
  );
}
