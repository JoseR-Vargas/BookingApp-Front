// "Portada" tab (SPEC 53): the texts of the public home and the photo behind its header (SPEC 61). An empty field shows the default text, which is
// its placeholder. The preview follows the form; nothing is published until "Guardar".

import { useState } from 'react';
import { deleteHeroImage, saveHeroImage, saveHomeTexts } from '../../../services/adminService.js';
import { useBranding } from '../../../state/brandingState.jsx';
import { toast } from '../../../ui/toast.js';
import { backendAssetUrl } from '../../../utils/assetUrl.js';
import HeroBackdrop from '../../home/HeroBackdrop.jsx';
import { HOME_MAX_LENGTHS, resolveHomeTexts } from '../../home/homeDefaults.js';
import Button from '../../ui/Button.jsx';
import Spinner from '../../ui/Spinner.jsx';
import Card from '../Card.jsx';
import { CONTROL, Field, FormError, SaveButton } from './configParts.jsx';
import HeroPhotoField from './HeroPhotoField.jsx';

const HERO_FIELDS = [
  { key: 'heroEyebrow', label: 'Etiqueta' },
  { key: 'heroTitle', label: 'Título' },
  { key: 'heroSubtitle', label: 'Bajada', long: true },
  { key: 'reserveButton', label: 'Botón de la cabecera' },
];
const SECTION_FIELDS = [
  { key: 'servicesTitle', label: 'Título de la sección' },
  { key: 'servicesSubtitle', label: 'Bajada de la sección' },
];
const CLOSING_FIELDS = [
  { key: 'servicesButton', label: 'Botón de la sección' },
  { key: 'footerTagline', label: 'Lema del pie' },
];
const TEXT_KEYS = [...HERO_FIELDS, ...SECTION_FIELDS, ...CLOSING_FIELDS].map(({ key }) => key);
const CARDS = [0, 1, 2];

const toForm = (homeTexts = {}) => ({
  ...Object.fromEntries(TEXT_KEYS.map((key) => [key, homeTexts[key] ?? ''])),
  cards: CARDS.map((index) => ({
    title: homeTexts.cards?.[index]?.title ?? '',
    text: homeTexts.cards?.[index]?.text ?? '',
  })),
});

/** The texts that say something: what the home would show instead of the defaults. */
const written = (texts) =>
  Object.fromEntries(
    Object.entries(texts)
      .filter(([, value]) => typeof value === 'string' && value.trim())
      .map(([key, value]) => [key, value.trim()]),
  );

const toHomeTexts = (form) => ({ ...written(form), cards: form.cards.map(written) });

/** The saved photo in the shape the form edits. */
const toHero = (image) =>
  image ? { src: backendAssetUrl(image.url), focus: image.focus, intensity: image.intensity } : null;

function TextField({ id, label, value, placeholder, max, long, onChange }) {
  const Control = long ? 'textarea' : 'input';
  return (
    <Field id={id} label={label}>
      <Control
        id={id}
        data-testid={id}
        {...(long ? { rows: 3 } : { type: 'text' })}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        aria-describedby={`${id}-count`}
        // Every text is a single line: a pasted line break becomes a space.
        onChange={(event) => onChange(event.target.value.replace(/[\r\n]+/g, ' '))}
        className={CONTROL}
      />
      <div className="mt-1 flex items-center justify-between gap-3 text-xs text-text-muted">
        <span id={`${id}-count`}>{value.length}/{max}</span>
        <button
          type="button"
          aria-label={`Restaurar texto original: ${label}`}
          disabled={value === ''}
          onClick={() => onChange('')}
          className="cursor-pointer font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:text-text-muted disabled:no-underline touch:min-h-11"
        >
          Restaurar texto original
        </button>
      </div>
    </Field>
  );
}

const PREVIEW_BUTTON = 'inline-block max-w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground';

/** A reduced header and services section, with the brand colors of the page. */
function Preview({ texts, hero }) {
  return (
    <div
      role="region"
      aria-label="Vista previa de la portada"
      data-testid="home-preview"
      className="overflow-hidden rounded-md border border-border-subtle text-center [overflow-wrap:anywhere]"
    >
      <div className="relative bg-bg-primary px-4 py-8">
        {hero && <HeroBackdrop {...hero} />}
        <div className="relative">
          <p className={`mb-2 text-xs font-semibold tracking-widest uppercase ${hero ? 'text-text-primary' : 'text-accent'}`}>{texts.heroEyebrow}</p>
          <p className="mb-3 font-display text-2xl font-bold text-text-primary uppercase">{texts.heroTitle}</p>
          <p className={`mx-auto mb-4 max-w-[480px] text-sm ${hero ? 'text-text-primary' : 'text-text-secondary'}`}>{texts.heroSubtitle}</p>
          <span className={PREVIEW_BUTTON}>{texts.reserveButton}</span>
        </div>
      </div>
      <div className="bg-bg-secondary px-4 py-8">
        <p className="mb-1 font-display text-lg font-bold text-text-primary uppercase">{texts.servicesTitle}</p>
        <p className="mb-4 text-sm text-text-secondary">{texts.servicesSubtitle}</p>
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          {texts.cards.map((card, index) => (
            <div key={index} className="border border-border bg-bg-primary p-4">
              <p className="mb-1 text-sm font-bold text-accent uppercase">{card.title}</p>
              <p className="text-xs text-text-secondary">{card.text}</p>
            </div>
          ))}
        </div>
        <span className={PREVIEW_BUTTON}>{texts.servicesButton}</span>
      </div>
      <p className="border-t border-border-subtle bg-bg-primary px-4 py-3 text-sm text-text-muted">{texts.footerTagline}</p>
    </div>
  );
}

/** Keyed by business: an unsaved draft never reaches another one. */
export default function HomeTextsTab() {
  const { slug } = useBranding();
  return <HomeTextsForm key={slug ?? ''} />;
}

function HomeTextsForm() {
  const { businessName, homeTexts, heroImage, status, setBranding, refresh } = useBranding();
  // Null until the first edit.
  const [draft, setDraft] = useState(null);
  // Undefined until the first change; null removes the saved photo (SPEC 61).
  const [heroDraft, setHeroDraft] = useState(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Saving replaces every text: without knowing the saved ones it would erase them.
  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center gap-3 py-12 text-text-secondary">
        <Spinner />
        <span>Cargando la portada...</span>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 py-12 text-center text-text-secondary">
        <p>No pudimos cargar los textos de tu portada.</p>
        <Button size="sm" onClick={refresh}>Reintentar</Button>
      </div>
    );
  }

  const form = draft ?? toForm(homeTexts);
  const defaults = resolveHomeTexts({ businessName });

  const hero = heroDraft === undefined ? toHero(heroImage) : heroDraft;
  const texts = resolveHomeTexts({ businessName, homeTexts: toHomeTexts(form) });

  const update = (changes) => {
    setDraft({ ...form, ...changes });
    setError('');
  };
  const updateCard = (index, changes) =>
    update({ cards: form.cards.map((card, i) => (i === index ? { ...card, ...changes } : card)) });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      // Each part leaves the draft as soon as it is published: after a failure only the rest is pending.
      if (heroDraft !== undefined) {
        if (heroDraft) {
          const { dataUrl, focus, intensity } = heroDraft;
          setBranding(await saveHeroImage({ ...(dataUrl && { dataUrl }), focus, intensity }));
        } else if (heroImage) {
          setBranding(await deleteHeroImage());
        }
        setHeroDraft(undefined);
      }
      if (draft) {
        setBranding(await saveHomeTexts(toHomeTexts(form)));
        setDraft(null);
      }
      toast.success('Portada guardada');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const renderField = ({ key, label, long }) => (
    <TextField
      key={key}
      id={`home-${key}`}
      label={label}
      long={long}
      value={form[key]}
      placeholder={defaults[key]}
      max={HOME_MAX_LENGTHS[key]}
      onChange={(value) => update({ [key]: value })}
    />
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-6">
      <p className="text-sm text-text-secondary">
        Un campo vacío muestra el texto original. Los cambios se publican al guardar.
      </p>

      <Card title="Cabecera">
        <div className="grid gap-6 md:grid-cols-2">{HERO_FIELDS.map(renderField)}</div>
      </Card>

      <Card title="Foto de fondo">
        <HeroPhotoField
          hero={hero}
          texts={texts}
          onChange={(next) => {
            setHeroDraft(next);
            setError('');
          }}
        />
      </Card>

      <Card title="Sección de servicios">
        <div className="grid gap-6 md:grid-cols-2">
          {SECTION_FIELDS.map(renderField)}
          {CARDS.map((index) => (
            <fieldset key={index} className="grid gap-4 md:col-span-2 md:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold text-text-primary">Tarjeta {index + 1}</legend>
              <TextField
                id={`home-card-${index + 1}-title`}
                label={`Título de la tarjeta ${index + 1}`}
                value={form.cards[index].title}
                placeholder={defaults.cards[index].title}
                max={HOME_MAX_LENGTHS.cardTitle}
                onChange={(title) => updateCard(index, { title })}
              />
              <TextField
                id={`home-card-${index + 1}-text`}
                label={`Texto de la tarjeta ${index + 1}`}
                long
                value={form.cards[index].text}
                placeholder={defaults.cards[index].text}
                max={HOME_MAX_LENGTHS.cardText}
                onChange={(text) => updateCard(index, { text })}
              />
            </fieldset>
          ))}
          {CLOSING_FIELDS.map(renderField)}
        </div>
      </Card>

      <Card title="Vista previa">
        <Preview texts={texts} hero={hero} />
      </Card>

      <div>
        <FormError message={error} testId="home-error" />
        <div className="mt-4 flex justify-end">
          <SaveButton saving={saving} testId="home-save">Guardar</SaveButton>
        </div>
      </div>
    </form>
  );
}
