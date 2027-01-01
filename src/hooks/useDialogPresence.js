import { useEffect, useState } from 'react';

// Longer than the closing transition of the dialogs (150 ms the fade, 300 ms the box).
const LEAVE_MS = 400;

/**
 * Whether a dialog with a closing transition must still be rendered: while it is open, and after that
 * only for as long as the transition lasts.
 *
 * Headless UI (2.2.10) can miss the end of the transition when the dialog is closed while it is still
 * opening and React takes more than a frame to render: the dialog then stays mounted and blocks the
 * whole page. Unmounting it from here does not depend on that.
 */
export function useDialogPresence(open) {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useEffect(() => {
    if (open || !present) return undefined;
    const timer = setTimeout(() => setPresent(false), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [open, present]);

  return open || present;
}
