// "Foto de fondo" of the "Portada" tab (SPEC 61): picks the photo behind the header of the public
// home, its focus and its intensity. It only edits the draft; the tab publishes it on save.

import { useRef, useState } from 'react';
import { PHOTO_TYPES, resizeToFitJpeg } from '../../../utils/resizeImage.js';
import HeroBackdrop from '../../home/HeroBackdrop.jsx';
import Button from '../../ui/Button.jsx';
import { FormError } from './configParts.jsx';

const MIN_SIDE = 800;
const SMALL_PHOTO_WARNING = 'La foto es chica y puede verse borrosa. Recomendamos al menos 800 px en su lado menor.';
const INTENSITIES = [
  { value: 'soft', label: 'Suave' },
  { value: 'medium', label: 'Media' },
  { value: 'strong', label: 'Intensa' },
];
const AXES = [
  { key: 'x', label: 'Horizontal' },
  { key: 'y', label: 'Vertical' },
];
// Real proportions of the header, which fills the screen. Text sizes are the ones of `Hero.jsx` as a
// share of the frame width.
const FRAMES = [
  {
    label: 'Celular',
    frame: 'aspect-[390/844] w-36',
    eyebrow: 'text-[length:3cqw]',
    title: 'text-[length:11.5cqw]',
    body: 'text-[length:3.6cqw]',
    button: 'w-full py-[3cqw]',
  },
  {
    label: 'Computadora',
    frame: 'aspect-[1440/900] w-full max-w-[500px]',
    eyebrow: 'text-[length:1cqw]',
    title: 'text-[length:6.5cqw]',
    body: 'max-w-[34cqw] text-[length:1.2cqw]',
    button: 'px-[2cqw] py-[1cqw]',
  },
];

const percentage = (offset, size) => Math.min(100, Math.max(0, Math.round((offset / size) * 100)));

function HeaderFrame({ hero, texts, label, frame, eyebrow, title, body, button }) {
  return (
    <figure className="flex min-w-0 flex-col gap-2 first:shrink-0 last:flex-1">
      <div role="img" aria-label={label} className={`relative overflow-hidden rounded-md border border-border ${frame}`}>
        <HeroBackdrop {...hero} />
        <div className="@container relative flex h-full flex-col justify-center px-[5%] text-center text-text-primary [overflow-wrap:anywhere]">
          <p className={`mb-[2cqw] font-semibold tracking-widest uppercase ${eyebrow}`}>{texts.heroEyebrow}</p>
          <p className={`mb-[4cqw] font-display leading-[1.05] font-bold uppercase ${title}`}>{texts.heroTitle}</p>
          <p className={`mx-auto mb-[3cqw] ${body}`}>{texts.heroSubtitle}</p>
          <span className={`mx-auto rounded-full bg-primary font-medium text-primary-foreground ${body} ${button}`}>
            {texts.reserveButton}
          </span>
        </div>
      </div>
      <figcaption className="text-xs text-text-muted">{label}</figcaption>
    </figure>
  );
}

/**
 * @param hero {{src: string, focus: {x: number, y: number}, intensity: string, dataUrl?: string}|null}
 * @param onChange {(hero: object|null) => void} `dataUrl` is present only for a photo picked now
 */
export default function HeroPhotoField({ hero, texts, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [small, setSmall] = useState(false);
  const fileInput = useRef(null);

  const pick = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const { dataUrl, width, height } = await resizeToFitJpeg(file);
      setSmall(Math.min(width, height) < MIN_SIDE);
      onChange({ src: dataUrl, dataUrl, focus: { x: 50, y: 50 }, intensity: hero?.intensity ?? 'medium' });
    } catch (err) {
      setError(err.message);
    } finally {
      // The same file can be picked again.
      if (fileInput.current) fileInput.current.value = '';
      setBusy(false);
    }
  };

  const remove = () => {
    setError('');
    setSmall(false);
    onChange(null);
  };

  const focusAt = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    onChange({
      ...hero,
      focus: { x: percentage(event.clientX - box.left, box.width), y: percentage(event.clientY - box.top, box.height) },
    });
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="hero-photo" className="text-sm font-semibold text-text-secondary">
            {hero ? 'Cambiar foto' : 'Elegir foto'}
          </label>
          <input
            id="hero-photo"
            ref={fileInput}
            data-testid="hero-photo"
            type="file"
            accept={PHOTO_TYPES.join(',')}
            disabled={busy}
            onChange={pick}
            aria-describedby="hero-photo-hint"
            className="max-w-full text-sm text-text-secondary file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-bg-tertiary file:px-3 file:py-1.5 file:text-text-primary"
          />
          <p id="hero-photo-hint" className="text-xs text-text-muted">
            PNG, JPG o WebP de hasta 10 MB. La ajustamos sola. Se ve detrás del título y del botón.
          </p>
        </div>
        {hero && <Button variant="outline" size="sm" type="button" disabled={busy} onClick={remove}>Quitar foto</Button>}
      </div>
      <FormError message={error} testId="hero-photo-error" />

      {hero && (
        <>
          {small && <p role="status" className="text-sm text-text-primary">{SMALL_PHOTO_WARNING}</p>}
          <div className="grid gap-6 md:grid-cols-2">
            <fieldset className="min-w-0">
              <legend className="mb-1 text-sm font-semibold text-text-secondary">Punto de enfoque</legend>
              <p className="mb-3 text-xs text-text-muted">Toca la parte de la foto que debe verse siempre.</p>
              {/* A shortcut with the pointer; the sliders below do the same with the keyboard. */}
              <div data-testid="hero-focus" onClick={focusAt} className="relative mb-4 w-fit cursor-crosshair overflow-hidden rounded-md">
                <img src={hero.src} alt="Foto elegida" className="block max-h-72 max-w-full" />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute size-7 -translate-1/2 rounded-full border-3 border-white shadow-[0_0_0_2px_#000,inset_0_0_0_2px_#000]"
                  style={{ left: `${hero.focus.x}%`, top: `${hero.focus.y}%` }}
                />
              </div>
              {AXES.map(({ key, label }) => (
                <div key={key} className="mb-2 flex items-center gap-3">
                  <label htmlFor={`hero-focus-${key}`} className="w-20 shrink-0 text-sm text-text-secondary">{label}</label>
                  <input
                    id={`hero-focus-${key}`}
                    type="range"
                    min="0"
                    max="100"
                    value={hero.focus[key]}
                    onChange={(event) => onChange({ ...hero, focus: { ...hero.focus, [key]: Number(event.target.value) } })}
                    className="h-11 min-w-0 flex-1 cursor-pointer accent-[var(--color-accent)]"
                  />
                </div>
              ))}
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="mb-1 text-sm font-semibold text-text-secondary">Intensidad</legend>
              <p className="mb-3 text-xs text-text-muted">Si tus colores tienen poco contraste, la foto se ve más suave para que el texto se lea.</p>
              <div className="flex flex-wrap gap-x-6">
                {INTENSITIES.map(({ value, label }) => (
                  <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-text-primary">
                    <input
                      type="radio"
                      name="hero-intensity"
                      value={value}
                      checked={hero.intensity === value}
                      onChange={() => onChange({ ...hero, intensity: value })}
                      className="size-4 accent-[var(--color-accent)]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div role="region" aria-label="Vista previa de la cabecera" data-testid="hero-preview" className="flex flex-wrap items-end gap-6">
            {FRAMES.map((frame) => <HeaderFrame key={frame.label} hero={hero} texts={texts} {...frame} />)}
          </div>
        </>
      )}
    </div>
  );
}
