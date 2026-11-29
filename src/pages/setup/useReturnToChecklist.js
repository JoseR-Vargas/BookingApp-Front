import { useCallback, useState } from 'react';
import { pendingSteps } from './progress.js';

/** Scrolls the page to the top, where the checklist of the four steps is. */
const scrollToChecklist = () => window.scrollTo({ top: 0, behavior: 'smooth' });

/**
 * The one rule of the four steps (spec 28), shared by all of them: after a step saves, the page
 * refreshes the catalog and, while some step is still pending, goes back to the checklist at the
 * top so the owner sees the progress and the next step. With the four done it does not move.
 *
 * `refresh` answers the fresh catalog (or null when it could not be read).
 */
export function useReturnToChecklist(refresh, scroll = scrollToChecklist) {
  const [saved, setSaved] = useState(() => new Set());

  /** The `onChanged` handler of the step `key`. */
  const onStepSaved = useCallback((key) => async () => {
    const nextSaved = new Set(saved).add(key);
    setSaved(nextSaved);
    const fresh = await refresh();
    if (fresh && pendingSteps(fresh, nextSaved).length > 0) scroll();
  }, [saved, refresh, scroll]);

  return { saved, onStepSaved };
}
