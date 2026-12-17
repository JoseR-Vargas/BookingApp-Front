// The card of the login page (same background, grid and tokens), shared by the pages that recover
// the password (spec 42), so the three read as one flow.

import BrandMark from '../../components/ui/BrandMark.jsx';
import { CONTROL_CLASSES, LABEL_CLASSES } from '../../components/ui/controls.js';
import PasswordInput from '../../components/ui/PasswordInput.jsx';

export const LINK_CLASSES =
  'text-text-secondary no-underline transition-colors duration-150 ease-[ease] hover:text-accent touch:inline-flex touch:min-h-11 touch:items-center';

export function Field({ id, label, spacing, ...inputProps }) {
  return (
    <div className={spacing}>
      <label htmlFor={id} className={LABEL_CLASSES}>{label}</label>
      {inputProps.type === 'password'
        ? <PasswordInput id={id} name={id} required className={CONTROL_CLASSES} {...inputProps} />
        : <input id={id} name={id} required className={CONTROL_CLASSES} {...inputProps} />}
    </div>
  );
}

export default function AuthCard({ subtitle, children }) {
  return (
    <main className="flex min-h-screen-dvh items-center justify-center bg-linear-[135deg,var(--color-bg-primary)_0%,var(--color-bg-tertiary)_100%] px-3">
      <div className="-mx-3 flex w-full flex-wrap justify-center">
        <div className="w-full px-3 md:w-1/2 lg:w-1/3">
          <div className="rounded-lg border border-border bg-bg-secondary shadow-lg">
            <div className="p-12 lte-sm:p-8">
              <div className="mb-6 text-center">
                <h1 className="mb-2 font-display text-[calc(1.325rem+0.9vw)] font-bold [overflow-wrap:anywhere] xl:text-[2rem]">
                  <BrandMark logoClassName="h-[1.2em] w-[1.2em]" />
                </h1>
                <p className="mb-4 leading-loose text-text-secondary">{subtitle}</p>
              </div>
              {children}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
