// Public site of the product (specs 25 and 27): what BookingApp offers, the plans and how to start.
// The sign-up form of the spec 21 is reused: a business created here gets its owner and its session.
// Colors, fonts and radii are the tokens of the app: nothing here adds a color.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandMark from '../components/ui/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import { PLANS } from '../billing/plans.js';
import { apiClient } from '../core/apiClient.js';

/** The price of a plan as the site shows it: the free plan says so, a paid one shows what the backend charges. */
const priceText = (plan, price) => {
  if (plan.id === 'gratis') return '21 días gratis';
  // A hole where the price should be looks like a mistake: say it is pending (spec 33).
  if (!price) return 'Precio a confirmar';
  return `$ ${new Intl.NumberFormat('es-UY').format(price.amount)} ${price.currency}/mes`;
};

// Only the trial is free, and it lasts 21 days (spec 32): the paid plans say what the owner does, and
// they do it from the panel.
const TRIAL_DAYS = 21;
const CALLS_TO_ACTION = {
  gratis: 'Empezar prueba gratis',
  pro: 'Elegir Pro',
  negocio: 'Elegir Negocio',
};

const FEATURES = [
  ['Reservas con confirmación por correo', 'Tu cliente elige y recibe la confirmación al instante.'],
  ['Una página para compartir', 'Un enlace con tus servicios y tu disponibilidad real.'],
  ['Tu equipo, tus locales, tus horarios', 'Cada profesional con su agenda; cada local con su horario.'],
  ['Recordatorios antes de la cita', 'Menos ausencias, sin que escribas a nadie.'],
  ['Cada negocio con sus datos', 'Tus clientes, tus usuarios y tu plan son solo tuyos.'],
];

const SLOTS = ['09:00', '09:30', '10:30', '11:00', '12:30', '16:00'];
const DAYS = [['Lun', '2'], ['Mar', '3'], ['Mié', '4'], ['Jue', '5']];

/** A sample of what the customer of a business sees. Decorative: the real page lives under /n/<slug>. */
function BookingSample() {
  return (
    <div
      aria-hidden="true"
      className="w-full max-w-sm rounded-xl border border-border bg-bg-secondary p-5 shadow-accent"
    >
      <p className="font-display text-lg font-bold">Barbería Sur</p>
      <p className="mb-4 text-sm text-text-secondary">Corte clásico · 30 min</p>
      <div className="mb-4 grid grid-cols-4 gap-2">
        {DAYS.map(([name, number], position) => (
          <div
            key={name}
            className={`rounded-lg border px-2 py-2 text-center text-sm ${position === 1 ? 'border-accent text-accent' : 'border-border-subtle text-text-secondary'}`}
          >
            <span className="block text-xs">{name}</span>
            <strong className="text-base">{number}</strong>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {SLOTS.map((time, position) => {
          const taken = position === 1 || position === 4;
          const picked = position === 3;
          let look = 'border-border text-text-primary';
          if (taken) look = 'border-border-subtle text-text-muted line-through';
          if (picked) look = 'border-primary-line motion-safe:animate-slot-pick motion-reduce:bg-primary motion-reduce:text-primary-foreground';
          return (
            <span key={time} className={`rounded-full border px-2 py-2 text-center text-sm ${look}`}>{time}</span>
          );
        })}
      </div>
      <div className="mt-5 rounded-full border border-primary-line bg-primary py-3 text-center text-sm font-medium text-primary-foreground">
        Confirmar reserva
      </div>
    </div>
  );
}

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-1 h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

export default function SaasSite() {
  // The prices come from the backend (they are configuration, not code). Without them the plans show with no price.
  const [prices, setPrices] = useState({});

  useEffect(() => {
    apiClient.get('/api/plans')
      .then((answer) => setPrices(Object.fromEntries((answer.plans || []).filter((item) => item.price).map((item) => [item.id, item.price]))))
      .catch(() => {});
  }, []);

  return (
    <main className="min-h-screen-dvh bg-bg-primary">
      <header className="mx-auto flex max-w-page-lg items-center justify-between px-4 py-6">
        <BrandMark textClassName="font-display text-lg font-bold" logoClassName="h-8 w-8" />
        <nav className="flex items-center gap-4">
          <Link to="/empezar" className="text-sm font-medium text-accent no-underline hover:underline">Empezar</Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-page-lg items-center gap-12 px-4 py-12 md:grid-cols-[1.2fr_1fr] md:py-20">
        <div>
          <h1 className="mb-5 font-display text-3xl font-bold leading-tight tracking-tight md:text-4xl">
            Tus clientes reservan solos. Vos atendés.
          </h1>
          <p className="mb-8 max-w-xl text-md leading-loose text-text-secondary">
            Creá tu negocio, cargá tus servicios y horarios, y empezá a recibir reservas en minutos.
            Probalo {TRIAL_DAYS} días gratis, sin tarjeta.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button href="/empezar">Probar {TRIAL_DAYS} días gratis</Button>
            <Button variant="secondary" href="/n/principal">Ver una demo</Button>
          </div>
        </div>
        <div className="flex justify-center md:justify-end">
          <BookingSample />
        </div>
      </section>

      <section aria-label="Planes" className="mx-auto max-w-page-lg px-4 py-12">
        <h2 className="mb-2 font-display text-2xl font-bold">Planes</h2>
        <p className="mb-8 text-text-secondary">
          Probás {TRIAL_DAYS} días gratis. Cuando termina la prueba, elegís un plan de pago para que tus clientes sigan reservando.
        </p>
        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3">
          {PLANS.map((plan) => {
            const featured = plan.id === 'pro';
            const free = plan.id === 'gratis';
            // The trial gives the benefits of Pro (spec 33): the card shows what the trial really allows.
            const shown = free ? PLANS.find((item) => item.id === 'pro') : plan;
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-xl border p-6 ${featured ? 'border-primary-line bg-primary text-primary-foreground shadow-accent md:-my-3 md:py-9' : 'border-border bg-bg-secondary'}`}
              >
                {featured && (
                  <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-medium text-bg-primary">
                    El más elegido
                  </span>
                )}
                <h3 className={`mb-1 font-display text-xl font-bold ${featured ? 'text-primary-foreground' : ''}`}>{free ? 'Prueba gratis' : plan.name}</h3>
                <p className={`${free ? 'mb-1' : 'mb-5'} text-2xl font-bold ${featured ? 'text-primary-foreground' : 'text-text-primary'}`}>{priceText(plan, prices[plan.id])}</p>
                {free && <p className="mb-5 text-sm text-text-secondary">Los mismos beneficios del plan Pro, por {TRIAL_DAYS} días.</p>}
                <ul className={`mb-6 space-y-2 text-sm ${featured ? '' : 'text-text-secondary'}`}>
                  <li className="flex gap-2"><Check />{shown.limits.professionals} {shown.limits.professionals === 1 ? 'profesional' : 'profesionales'}</li>
                  <li className="flex gap-2"><Check />{shown.limits.locations} {shown.limits.locations === 1 ? 'local' : 'locales'}</li>
                  <li className="flex gap-2"><Check />{shown.limits.bookingsPerMonth} reservas al mes</li>
                  <li className="flex gap-2"><Check />Página pública: {shown.limits.publicPage ? 'sí' : 'no'}</li>
                  <li className="flex gap-2"><Check />Recordatorios: {shown.limits.reminders ? 'sí' : 'no'}</li>
                </ul>
                <div className="mt-auto">
                  <Button
                    href="/empezar"
                    variant={featured ? 'secondary' : free ? 'primary' : 'secondary'}
                    size="sm"
                    className="w-full"
                  >
                    {CALLS_TO_ACTION[plan.id]}
                  </Button>
                  <p className={`mt-3 text-center text-xs ${featured ? 'opacity-80' : 'text-text-muted'}`}>
                    {free
                      ? `Al terminar los ${TRIAL_DAYS} días, tu negocio se pausa hasta que elijas un plan.`
                      : 'Creás tu negocio y contratás desde el panel.'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="Qué incluye" className="mx-auto max-w-page-lg px-4 py-12">
        <h2 className="mb-8 font-display text-2xl font-bold">Qué incluye</h2>
        <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">
          {FEATURES.map(([title, detail]) => (
            <li key={title} className="flex gap-3">
              <Check />
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-text-secondary">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Empezar" className="mx-auto max-w-page-lg px-4 pb-20 pt-8">
        <div className="rounded-xl border border-primary-line bg-primary px-6 py-12 text-center text-primary-foreground">
          <h2 className="mb-3 font-display text-2xl font-bold text-primary-foreground">Tu primera reserva puede llegar hoy</h2>
          <p className="mx-auto mb-6 max-w-xl text-sm leading-loose opacity-90">
            Probalo {TRIAL_DAYS} días gratis. Crear tu negocio lleva unos minutos.
          </p>
          <Button href="/empezar" variant="secondary">Probar {TRIAL_DAYS} días gratis</Button>
        </div>
      </section>
    </main>
  );
}
