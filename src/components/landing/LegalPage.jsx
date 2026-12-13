// Layout of the legal pages (SPEC 38): the landing header and footer around a draft text.
// The texts are drafts until the owner gets a legal review, and the page says so at the top.

import LandingFooter from './LandingFooter.jsx';
import LandingHeader from './LandingHeader.jsx';

const TRIAL_DAYS = 21;

/** `sections` is a list of { title, paragraphs }. `updated` is the date of the draft, as text. */
export default function LegalPage({ title, updated, sections }) {
  return (
    <div className="min-h-screen-dvh bg-bg-primary">
      <LandingHeader trialDays={TRIAL_DAYS} sectionBase="/" />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p role="note" className="mb-8 rounded-lg border border-accent bg-accent-muted px-4 py-3 text-sm font-medium">
          Borrador pendiente de revisión legal. Este texto todavía no es definitivo.
        </p>
        <h1 className="mb-2 font-display text-3xl font-bold">{title}</h1>
        <p className="mb-10 text-sm text-text-secondary">Última actualización: {updated}</p>
        {sections.map((section) => (
          <section key={section.title} className="mb-8">
            <h2 className="mb-3 font-display text-xl font-bold">{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mb-3 leading-loose text-text-secondary">{paragraph}</p>
            ))}
          </section>
        ))}
      </main>
      <LandingFooter />
    </div>
  );
}
