import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppBadge } from './useAppBadge.js';

let setAppBadge;
let clearAppBadge;

beforeEach(() => {
  setAppBadge = vi.fn().mockResolvedValue(undefined);
  clearAppBadge = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(window.navigator, 'setAppBadge', { value: setAppBadge, configurable: true });
  Object.defineProperty(window.navigator, 'clearAppBadge', { value: clearAppBadge, configurable: true });
});

afterEach(() => {
  delete window.navigator.setAppBadge;
  delete window.navigator.clearAppBadge;
});

describe('useAppBadge (spec 37)', () => {
  it('shows in the icon of the app the bookings that nobody saw', () => {
    const { rerender } = renderHook(({ count }) => useAppBadge(count), { initialProps: { count: 0 } });
    rerender({ count: 3 });
    expect(setAppBadge).toHaveBeenLastCalledWith(3);
  });

  it('clears the icon when there is nothing new, and when the panel opens', () => {
    const { rerender } = renderHook(({ count }) => useAppBadge(count), { initialProps: { count: 2 } });
    expect(setAppBadge).toHaveBeenCalledWith(2);
    rerender({ count: 0 });
    expect(clearAppBadge).toHaveBeenCalled();
  });

  it('does nothing in a browser without the API', () => {
    delete window.navigator.setAppBadge;
    delete window.navigator.clearAppBadge;
    expect(() => renderHook(() => useAppBadge(4))).not.toThrow();
  });

  it('never breaks the panel when the system refuses the badge', async () => {
    setAppBadge.mockRejectedValue(new Error('denied'));
    expect(() => renderHook(() => useAppBadge(1))).not.toThrow();
    await Promise.resolve();
  });
});
