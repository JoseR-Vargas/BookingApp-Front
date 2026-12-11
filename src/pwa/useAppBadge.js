// The unread bookings in the icon of the installed app (spec 37), where the system allows it (Android Chrome,
// and iPhone from 16.4 with the app on the home screen). It is the same number as the bell of the panel; with no
// new bookings the icon is cleared. A browser without the API, or a system that refuses, changes nothing.

import { useEffect } from 'react';

export function useAppBadge(count) {
  useEffect(() => {
    const nav = window.navigator;
    const apply = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.();
    // The promise may be rejected (permission, private mode): the panel does not care.
    if (apply && typeof apply.catch === 'function') apply.catch(() => undefined);
  }, [count]);
}
