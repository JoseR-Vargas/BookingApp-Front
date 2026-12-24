import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import usePrefersReducedMotion from './usePrefersReducedMotion.js';

/** A controllable `matchMedia` for the reduced-motion query. */
const installMatchMedia = (initial) => {
  const listeners = new Set();
  const query = { matches: initial, addEventListener: (_type, fn) => listeners.add(fn), removeEventListener: (_type, fn) => listeners.delete(fn) };
  window.matchMedia = vi.fn(() => query);
  return {
    listeners,
    set(matches) {
      query.matches = matches;
      listeners.forEach((fn) => fn({ matches }));
    },
  };
};

const original = window.matchMedia;
afterEach(() => { window.matchMedia = original; });

describe('usePrefersReducedMotion (SPEC 40)', () => {
  it('reads the system preference on mount', () => {
    installMatchMedia(true);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(true);
    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('follows a live change of the preference', () => {
    const media = installMatchMedia(false);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
    act(() => media.set(true));
    expect(result.current).toBe(true);
  });

  it('stops listening on unmount', () => {
    const media = installMatchMedia(false);
    const { unmount } = renderHook(() => usePrefersReducedMotion());
    expect(media.listeners.size).toBe(1);
    unmount();
    expect(media.listeners.size).toBe(0);
  });

  // SPEC 45 guards the initial read for the prerender; in a browser the first render still reads it.
  it('already answers the preference on the first render', () => {
    installMatchMedia(true);
    const seen = [];
    renderHook(() => { seen.push(usePrefersReducedMotion()); });
    expect(seen[0]).toBe(true);
  });

  it('assumes motion is allowed where matchMedia does not exist', () => {
    window.matchMedia = undefined;
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
  });
});
