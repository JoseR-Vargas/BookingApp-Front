// Sticky header of the landing (SPEC 38). On phones the links collapse into a menu; the trial
// button stays visible from the `sm` breakpoint up (the hero repeats it right below on phones).

import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandMark from '../ui/BrandMark.jsx';
import Button from '../ui/Button.jsx';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const LINK = `block rounded-md px-3 py-2 text-sm font-medium text-text-primary no-underline hover:text-accent ${FOCUS}`;

// "Cómo funciona" points at the demo until the section of SPEC 39 exists.
const SECTIONS = [
  { href: '#demo', label: 'Cómo funciona' },
  { href: '#planes', label: 'Planes' },
  { href: '#preguntas', label: 'Preguntas' },
];

/** `sectionBase` is '/' outside the landing, so the section links go back to it. */
export default function LandingHeader({ trialDays, sectionBase = '' }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const close = () => setOpen(false);

  return (
    <header className="landing-ink sticky top-0 z-30 border-b border-border-subtle bg-bg-primary/90 backdrop-blur">
      <div className="mx-auto flex max-w-page-lg items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className={`flex items-center text-text-primary no-underline ${FOCUS}`}>
          <BrandMark textClassName="font-display text-lg font-bold" logoClassName="h-8 w-8" />
        </Link>

        <nav aria-label="Principal" className="flex items-center gap-2">
          <ul
            id={listId}
            className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col gap-1 border-b border-border-subtle bg-bg-primary px-4 py-3 md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0`}
          >
            {SECTIONS.map((section) => (
              <li key={section.href}>
                <a href={`${sectionBase}${section.href}`} onClick={close} className={LINK}>{section.label}</a>
              </li>
            ))}
            <li>
              <Link to="/login" onClick={close} className={LINK}>Ingresar</Link>
            </li>
          </ul>
          {/* Wrapped: Button's own `inline-flex` would override a `hidden` passed to it. */}
          <span className="hidden sm:block">
            <Button href="/empezar" size="xs">Probar {trialDays} días gratis</Button>
          </span>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((current) => !current)}
            className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border md:hidden ${FOCUS}`}
          >
            <span className="sr-only">Menú</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
            </svg>
          </button>
        </nav>
      </div>
    </header>
  );
}
