// Whether an element is on screen, through IntersectionObserver (SPEC 40). Returns a callback ref
// and a boolean. With `once`, the element stays "in view" after the first time and stops being
// observed. Where IntersectionObserver does not exist, the element counts as in view.

import { useCallback, useEffect, useState } from 'react';

// Without a window (the prerender of SPEC 45) the element counts as in view too.
const supported = () => typeof window !== 'undefined' && typeof window.IntersectionObserver === 'function';

export default function useInView({ once = false, rootMargin = '0px' } = {}) {
  const [element, setElement] = useState(null);
  const [inView, setInView] = useState(() => !supported());
  const ref = useCallback((node) => setElement(node), []);

  useEffect(() => {
    if (!element || !supported()) return undefined;
    const observer = new window.IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      if (once) {
        if (!visible) return;
        setInView(true);
        observer.disconnect();
        return;
      }
      setInView(visible);
    }, { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, once, rootMargin]);

  return [ref, inView];
}
