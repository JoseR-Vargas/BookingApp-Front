// SPEC 40: the landing has its own palette, isolated from the brand of the businesses (SPEC 03).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/index.css', 'utf8');

/** The declarations of a top-level rule such as `.landing { ... }`, as a { name: value } map. */
const scope = (selector) => {
  const match = css.match(new RegExp(`^${selector.replace('.', '\\.')}\\s*{([^}]*)}`, 'm'));
  if (!match) return null;
  return Object.fromEntries(
    [...match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
};

// Every variable the landing utilities resolve to. The derived `--color-*` are resolved at :root,
// and Preline's utilities read `--primary`, `--layer`... directly, so the scope must redeclare them all.
const TOKENS = [
  '--brand-accent',
  '--color-bg-primary', '--color-bg-secondary',
  '--color-text-primary', '--color-text-secondary', '--color-text-muted',
  '--color-accent', '--color-accent-muted',
  '--color-border', '--color-border-subtle',
  '--primary', '--primary-hover', '--primary-focus', '--primary-line', '--primary-foreground',
  '--layer', '--layer-hover', '--layer-line', '--layer-foreground',
];

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

describe.each([
  ['.landing', '#eef2fa'],
  ['.landing-ink', '#0e1a3a'],
])('Landing palette %s (SPEC 40)', (selector, background) => {
  const tokens = scope(selector);

  it('exists as a top-level rule', () => {
    expect(tokens).not.toBeNull();
  });

  it.each(TOKENS)('redeclares %s, so no business brand reaches the landing', (token) => {
    expect(tokens[token]).toBeTruthy();
    expect(tokens[token]).not.toMatch(/var\(--brand-/);
  });

  it('paints its background with the agreed color', () => {
    expect(tokens['--color-bg-primary'].toLowerCase()).toBe(background);
  });

  it.each([
    ['--color-text-primary', '--color-bg-primary'],
    ['--color-text-secondary', '--color-bg-primary'],
    ['--color-text-muted', '--color-bg-primary'],
    ['--color-text-primary', '--color-bg-secondary'],
    ['--color-text-secondary', '--color-bg-secondary'],
    ['--color-accent', '--color-bg-primary'],
    ['--primary-foreground', '--primary'],
    ['--layer-foreground', '--color-bg-primary'],
  ])('%s on %s meets WCAG AA (4.5:1)', (text, surface) => {
    expect(contrast(tokens[text], tokens[surface])).toBeGreaterThanOrEqual(4.5);
  });

  it('paints the primary buttons with the brand red, deepened to #E11937 to pass AA (owner, 2026-12-14)', () => {
    expect(tokens['--primary'].toLowerCase()).toBe('#e11937');
    expect(tokens['--primary-foreground'].toLowerCase()).toBe('#ffffff');
  });

  it('keeps the large blocks (Pro plan, closing band) in the brand blue', () => {
    expect(tokens['--landing-feature'].toLowerCase()).toBe('#295294');
  });

  it('never uses the brand red as a text or accent color', () => {
    ['--color-text-primary', '--color-text-secondary', '--color-text-muted', '--color-accent']
      .forEach((token) => expect(tokens[token].toLowerCase()).not.toBe('#f62039'));
  });
});
