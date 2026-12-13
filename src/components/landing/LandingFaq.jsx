// Frequent questions of the landing (SPEC 38). Native <details>: accessible and with no JavaScript.

import { FAQ } from './landingContent.js';

export default function LandingFaq() {
  return (
    <section id="preguntas" aria-label="Preguntas frecuentes" className="mx-auto max-w-page-lg scroll-mt-24 px-4 py-12">
      <h2 className="mb-6 font-display text-2xl font-bold">Preguntas frecuentes</h2>
      <div className="max-w-3xl divide-y divide-border-subtle border-y border-border-subtle">
        {FAQ.map((item) => (
          <details key={item.question} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-accent transition-transform group-open:rotate-45 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M10 4v12M4 10h12" />
              </svg>
            </summary>
            <p className="mt-3 max-w-2xl text-text-secondary">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
