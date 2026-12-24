// Live board of sample bookings under the hero (SPEC 40), like an airport split-flap board.
// The bookings are samples and the board says so ("Ejemplo en vivo"). The animated board is
// aria-hidden with a sentence for screen readers instead: an aria-live row every 4 s would be noise.
// It pauses off screen and in a hidden tab, and stays still with reduced motion.

import { useEffect, useMemo, useState } from 'react';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion.js';
import useInView from '../../hooks/useInView.js';
import FlapText from './FlapText.jsx';
import { BOARD_INTERVAL_MS, BOARD_ROWS, TRADES } from './landingContent.js';

const STATUS = 'CONFIRMADA';

/** One sample booking per free time of every trade, alternating the trades. */
export function boardBookings(trades) {
  const free = trades.map((trade) => trade.slots
    .filter((time) => !trade.taken.includes(time))
    .map((time) => ({ time, service: trade.service, business: trade.business })));
  const longest = Math.max(...free.map((list) => list.length));
  const bookings = [];
  for (let index = 0; index < longest; index += 1) {
    free.forEach((list) => { if (list[index]) bookings.push(list[index]); });
  }
  return bookings;
}

/** Whether the tab is visible, following `visibilitychange`. */
function usePageVisible() {
  // Without a document (the prerender of SPEC 45) the tab counts as visible.
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

function BoardRow({ row, animate }) {
  return (
    <li
      data-board-row
      data-pinned={row.pinned ? 'true' : undefined}
      className={`grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 border-l-2 px-3 py-2.5 text-sm uppercase tabular-nums sm:grid-cols-[6rem_1.2fr_1fr_auto] sm:px-4 ${row.pinned ? 'border-l-[#f62039] bg-[#f62039]/12' : 'border-l-transparent'}`}
    >
      <span className="font-semibold text-text-primary">
        <FlapText text={row.time} animate={animate} tile />
      </span>
      <span className="min-w-0 overflow-hidden whitespace-nowrap text-text-primary">
        <FlapText text={row.service.toUpperCase()} animate={animate} offset={120} />
      </span>
      <span className="hidden min-w-0 overflow-hidden whitespace-nowrap text-text-secondary sm:block">
        <FlapText text={row.business.toUpperCase()} animate={animate} offset={240} />
      </span>
      <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent">
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${row.pinned ? 'bg-[#f62039]' : 'bg-accent'}`} />
        {/* On phones the dot alone says it: the word needs the room of the service. */}
        <span className="hidden sm:inline">
          <FlapText text={STATUS} animate={animate} offset={360} />
        </span>
      </span>
    </li>
  );
}

/** `pinned` is the booking confirmed in the demo ({ time, service, business }) or null. */
export default function FlapBoard({ pinned = null }) {
  const bookings = useMemo(() => boardBookings(TRADES), []);
  const reduced = usePrefersReducedMotion();
  const pageVisible = usePageVisible();
  const [ref, inView] = useInView();
  // The first rows show still; every later row flips in.
  const [state, setState] = useState(() => ({
    next: BOARD_ROWS,
    rows: bookings.slice(0, BOARD_ROWS).map((booking, index) => ({ ...booking, id: `b${index}`, fresh: false })),
  }));
  const running = !reduced && pageVisible && inView;

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => {
      setState(({ next, rows }) => {
        const booking = bookings[next % bookings.length];
        return {
          next: next + 1,
          rows: [{ ...booking, id: `b${next}`, fresh: true }, ...rows].slice(0, BOARD_ROWS),
        };
      });
    }, BOARD_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [running, bookings]);

  const shown = pinned
    ? [{ ...pinned, id: `pinned-${pinned.time}-${pinned.business}`, pinned: true, fresh: true }, ...state.rows.slice(0, BOARD_ROWS - 1)]
    : state.rows;

  return (
    <section ref={ref} aria-labelledby="live-board-title" className="mx-auto max-w-page-lg px-4 pb-16 md:pb-20">
      <div className="mb-3 flex items-center gap-2">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#f62039] motion-safe:animate-live-dot" />
        <h2 id="live-board-title" className="font-body text-sm font-semibold text-text-secondary">Ejemplo en vivo</h2>
      </div>
      <p className="sr-only">Ejemplo de reservas que llegan a un negocio mientras atiende.</p>
      <div data-board aria-hidden="true" className="overflow-hidden rounded-xl border border-border bg-bg-secondary">
        <div className="grid grid-cols-[5.5rem_1fr_auto] gap-3 border-b border-border-subtle px-3 py-2 text-xs text-text-muted sm:grid-cols-[6rem_1.2fr_1fr_auto] sm:px-4">
          <span>Hora</span>
          <span>Servicio</span>
          <span className="hidden sm:block">Negocio</span>
          <span className="hidden sm:block">Estado</span>
        </div>
        <ul className="divide-y divide-border-subtle">
          {shown.map((row) => (
            <BoardRow key={row.id} row={row} animate={row.fresh && !reduced} />
          ))}
        </ul>
      </div>
    </section>
  );
}
