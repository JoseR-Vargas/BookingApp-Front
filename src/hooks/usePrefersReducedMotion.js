// Whether the person asked the system for reduced motion (SPEC 40). Follows a live change of the
// setting. Where matchMedia does not exist, motion counts as allowed.

import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

// Without a window (the prerender of SPEC 45) there is no preference.
const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

const read = () => (hasMatchMedia() ? window.matchMedia(QUERY).matches : false);

export default function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(read);

  useEffect(() => {
    if (!hasMatchMedia()) return undefined;
    const media = window.matchMedia(QUERY);
    const onChange = (event) => setReduced(event.matches);
    setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
