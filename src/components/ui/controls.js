// Utility-class strings for plain form controls (legacy framework `.form-control` / `.form-label`
// plus the dark overrides of base.css). Complete literals so Tailwind can detect every class.

export const CONTROL_CLASSES =
  'block w-full appearance-none rounded-md border border-border-subtle bg-bg-tertiary px-3 py-1.5 text-base leading-normal text-text-primary touch:min-h-11 transition-[border-color,box-shadow] duration-150 ease-[ease] placeholder:text-text-muted placeholder:opacity-100 focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-muted)] focus:outline-none';

// Preline advanced-select skin for the admin forms (see ui/Select.jsx): the same box as
// CONTROL_CLASSES, so a select looks like the inputs next to it. `NATIVE` is what the plain <select>
// looks like until the plugin has built its own control.
export const SELECT_TOGGLE_CLASSES =
  'relative flex w-full cursor-pointer touch-manipulation items-center rounded-md border border-border-subtle bg-bg-tertiary py-1.5 pr-9 pl-3 text-left text-base leading-normal text-text-primary touch:min-h-11 transition-[border-color,box-shadow] duration-150 ease-[ease] hs-select-disabled:pointer-events-none hs-select-disabled:opacity-50 hs-select-opened:border-accent focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-muted)] focus:outline-none';

export const SELECT_NATIVE_CLASSES = `${CONTROL_CLASSES} touch-manipulation py-1.5 pr-9`;

export const LABEL_CLASSES = 'mb-2 inline-block text-sm font-semibold tracking-wide text-text-secondary';
