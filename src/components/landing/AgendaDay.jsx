// "Un día en tu agenda" (SPEC 39): the features of the product told as moments of a day, on a
// vertical timeline. It replaces the "Qué incluye" list; each feature appears once (`feature`).

import { AGENDA_DAY } from './landingContent.js';

export default function AgendaDay({ entries = AGENDA_DAY }) {
  return (
    <section aria-label="Un día en tu agenda" className="mx-auto max-w-page-lg px-4 py-12">
      <h2 className="mb-8 font-display text-2xl font-bold">Un día en tu agenda</h2>
      <ol className="relative max-w-2xl border-l-2 border-border pl-6">
        {entries.map((entry) => (
          <li key={entry.feature} className="relative mb-8 last:mb-0">
            <span aria-hidden="true" className="absolute top-1.5 -left-[1.95rem] h-3 w-3 rounded-full bg-accent" />
            <p className="mb-1 font-display text-sm font-bold tabular-nums text-accent">{entry.time}</p>
            <p className="font-semibold">{entry.title}</p>
            <p className="text-sm text-text-secondary">{entry.detail}</p>
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-text-muted">{entry.feature}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
