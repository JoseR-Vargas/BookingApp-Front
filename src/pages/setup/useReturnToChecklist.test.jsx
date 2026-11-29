import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useReturnToChecklist } from './useReturnToChecklist.js';

const full = { services: [{ id: 's' }], professionals: [{ id: 'p' }] };

describe('useReturnToChecklist (spec 28)', () => {
  it('goes back to the checklist after a save while some step is pending', async () => {
    const scroll = vi.fn();
    const refresh = vi.fn(async () => full);
    const { result } = renderHook(() => useReturnToChecklist(refresh, scroll));

    await act(async () => { await result.current.onStepSaved('schedule')(); });

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(result.current.saved.has('schedule')).toBe(true);
  });

  it('does not move when the four steps are done', async () => {
    const scroll = vi.fn();
    const refresh = vi.fn(async () => full);
    const { result } = renderHook(() => useReturnToChecklist(refresh, scroll));

    await act(async () => { await result.current.onStepSaved('schedule')(); });
    scroll.mockClear();
    await act(async () => { await result.current.onStepSaved('share')(); });

    expect(scroll).not.toHaveBeenCalled();
  });

  it('does not move when the catalog could not be read', async () => {
    const scroll = vi.fn();
    const { result } = renderHook(() => useReturnToChecklist(async () => null, scroll));

    await act(async () => { await result.current.onStepSaved('schedule')(); });

    expect(scroll).not.toHaveBeenCalled();
  });
});
