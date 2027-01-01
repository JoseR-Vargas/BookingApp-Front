import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDialogPresence } from './useDialogPresence.js';

describe('useDialogPresence', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const setup = (open) => renderHook((props) => useDialogPresence(props.open), { initialProps: { open } });
  const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); });

  it('is absent until it opens', () => {
    const { result, rerender } = setup(false);
    expect(result.current).toBe(false);
    rerender({ open: true });
    expect(result.current).toBe(true);
  });

  it('stays for the closing transition and then always goes away', () => {
    const { result, rerender } = setup(true);
    rerender({ open: false });
    wait(300);
    expect(result.current).toBe(true);
    wait(100);
    expect(result.current).toBe(false);
  });

  it('is not removed when it opens again during the closing transition', () => {
    const { result, rerender } = setup(true);
    rerender({ open: false });
    wait(200);
    rerender({ open: true });
    wait(1000);
    expect(result.current).toBe(true);
  });
});
