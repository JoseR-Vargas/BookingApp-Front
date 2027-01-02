import { useState } from 'react';
import { useBranding } from '../../state/brandingState.jsx';
import { heroPhotoOpacity } from '../../theme/brandTheme.js';

/**
 * The photo of the business behind a header (SPEC 61), veiled by the brand background. It fills its
 * nearest positioned parent. `focus` is the point of the photo that stays visible at any shape.
 * Until it loads, or when it fails, only the brand background shows.
 */
export default function HeroBackdrop({ src, focus, intensity }) {
  const { colors } = useBranding();
  const [loadedSrc, setLoadedSrc] = useState(null);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-bg-primary">
      <img
        src={src}
        alt=""
        decoding="async"
        onLoad={() => setLoadedSrc(src)}
        className="size-full max-w-none object-cover transition-opacity duration-500 motion-reduce:transition-none"
        style={{
          objectPosition: `${focus.x}% ${focus.y}%`,
          opacity: loadedSrc === src ? heroPhotoOpacity(intensity, colors) : 0,
        }}
      />
    </div>
  );
}
