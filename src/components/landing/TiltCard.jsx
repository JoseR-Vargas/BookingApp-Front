// Leans its content toward the mouse in 3D, with an electric-blue glow that follows it (SPEC 40).
// Only with a mouse (`pointer: fine`) and without reduced motion; otherwise it stays flat with the
// glow still. The style is written straight to the element: no re-render per pointer move.

import { useEffect, useRef, useState } from 'react';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion.js';

export const MAX_TILT_DEG = 6;

const FINE_POINTER = '(pointer: fine)';

function usePointerFine() {
  // Without a window (the prerender of SPEC 45) there is no mouse: the card renders flat.
  const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  const read = () => (hasMatchMedia() ? window.matchMedia(FINE_POINTER).matches : false);
  const [fine, setFine] = useState(read);
  useEffect(() => {
    if (!hasMatchMedia()) return undefined;
    const media = window.matchMedia(FINE_POINTER);
    const onChange = (event) => setFine(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return fine;
}

export default function TiltCard({ children }) {
  const ref = useRef(null);
  const reduced = usePrefersReducedMotion();
  const fine = usePointerFine();
  const enabled = fine && !reduced;

  const onPointerMove = (event) => {
    if (!enabled || event.pointerType === 'touch') return;
    const card = ref.current;
    const box = card.getBoundingClientRect();
    // 0..1 across the card; the corner under the pointer comes forward.
    const x = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    const y = Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1);
    const rotateY = ((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2);
    const rotateX = ((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2);
    card.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    card.style.setProperty('--glow-x', `${Math.round(x * 100)}%`);
    card.style.setProperty('--glow-y', `${Math.round(y * 100)}%`);
  };

  const onPointerLeave = () => {
    const card = ref.current;
    card.style.transform = '';
    card.style.removeProperty('--glow-x');
    card.style.removeProperty('--glow-y');
  };

  return (
    <div
      ref={ref}
      data-testid="tilt-card"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative isolate w-full max-w-sm transition-transform duration-200 ease-out will-change-transform motion-reduce:transition-none"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 -z-10 rounded-[2rem] opacity-80 blur-2xl"
        style={{ background: 'radial-gradient(circle at var(--glow-x, 50%) var(--glow-y, 50%), rgba(91, 140, 255, 0.45), transparent 60%)' }}
      />
      {children}
    </div>
  );
}
