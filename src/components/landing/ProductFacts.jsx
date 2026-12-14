// True facts of the product that count when they appear on screen (SPEC 40). They count once,
// in 1.2 s; with reduced motion they show their final values. The final phrase of every fact is in
// the DOM from the start (sr-only), so screen readers never hear a number mid-count.

import { useEffect, useState } from 'react';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion.js';
import useInView from '../../hooks/useInView.js';
import { PRODUCT_FACTS } from './landingContent.js';

export const COUNT_MS = 1200;
const FRAME_MS = 40;

const start = (fact) => fact.from ?? 0;
const ease = (t) => 1 - (1 - t) ** 3;

/** The value of every fact `elapsed` ms into the count. */
const valuesAt = (elapsed) => PRODUCT_FACTS.map((fact) => {
  const progress = ease(Math.min(elapsed / COUNT_MS, 1));
  return Math.round(start(fact) + (fact.value - start(fact)) * progress);
});

export default function ProductFacts() {
  const reduced = usePrefersReducedMotion();
  const [ref, inView] = useInView({ once: true, rootMargin: '0px 0px -10% 0px' });
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (reduced || !inView) return undefined;
    const timer = setInterval(() => {
      setElapsed((current) => {
        const next = current + FRAME_MS;
        if (next >= COUNT_MS) clearInterval(timer);
        return Math.min(next, COUNT_MS);
      });
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [reduced, inView]);

  const values = valuesAt(reduced ? COUNT_MS : elapsed);

  return (
    <section ref={ref} aria-label="BookingApp en cifras" className="mx-auto max-w-page-lg px-4 pt-14 pb-4">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
        {PRODUCT_FACTS.map((fact, index) => (
          <li key={fact.label} className="border-l-2 border-accent pl-4">
            <span className="sr-only">{`${fact.value}${fact.suffix ?? ''} ${fact.label}`}</span>
            <span aria-hidden="true" data-testid="fact-value" className="block font-display text-4xl font-bold tabular-nums text-text-primary">
              {`${values[index]}${fact.suffix ?? ''}`}
            </span>
            <span aria-hidden="true" className="mt-1 block text-sm text-text-secondary">{fact.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
