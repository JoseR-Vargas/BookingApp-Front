// Whether the person asked the system for reduced motion (SPEC 40). Follows a live change of the
// setting. Where matchMedia does not exist, motion counts as allowed.

import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const read = () => (typeof window.matchMedia === 'function' ? window.matchMedia(QUERY).matches : false);

export default function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(read);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(QUERY);
    const onChange = (event) => setReduced(event.matches);
    setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
