// A text whose characters flip in like a split-flap board (SPEC 40). Only transform and opacity
// animate. Without `animate` (or with reduced motion, via `motion-safe:`) the text just shows.

// One flip lasts 0.3 s; delays are capped so a whole row finishes within 1.2 s.
const STEP_MS = 22;
const MAX_DELAY_MS = 900;

/** `offset` shifts the start of this text, so the cells of a row flip one after another. */
export default function FlapText({ text, animate = false, offset = 0, tile = false }) {
  return (
    <span className="inline-flex [perspective:400px]">
      {[...text].map((char, position) => (
        <span
          // The characters of one text never reorder: the position is a stable key.
          key={position}
          data-flap
          className={`inline-block origin-top ${animate ? 'motion-safe:animate-flap' : ''} ${tile ? 'mx-px min-w-[1.1em] rounded-sm bg-bg-primary px-0.5 text-center' : ''}`}
          style={animate ? { animationDelay: `${Math.min(offset + position * STEP_MS, MAX_DELAY_MS)}ms` } : undefined}
        >
          {char === ' ' ? '\u00a0' : char}
        </span>
      ))}
    </span>
  );
}
