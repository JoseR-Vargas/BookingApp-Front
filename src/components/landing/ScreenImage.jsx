// A real screenshot of the product on the landing (SPEC 39): WebP 1x with its 2x, a fixed size so the
// page does not jump while it loads, and lazy, because it lives below the fold.

/** `src` has no extension: it serves `${src}.webp` and `${src}@2x.webp`. */
export default function ScreenImage({ src, alt, width, height, className = '' }) {
  return (
    <img
      src={`${src}.webp`}
      srcSet={`${src}.webp 1x, ${src}@2x.webp 2x`}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={`block h-auto w-full ${className}`}
    />
  );
}
