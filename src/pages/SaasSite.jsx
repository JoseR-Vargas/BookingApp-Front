// Public site of the product (specs 25 and 27): what BookingApp offers, the plans and how to start.
// The sign-up form of the spec 21 is reused: a business created here gets its owner and its session.
// Colors, fonts and radii are the tokens of the app: nothing here adds a color.

import { useEffect, useState } from 'react';
import Button from '../components/ui/Button.jsx';
import BookingDemo from '../components/landing/BookingDemo.jsx';
import TradePicker from '../components/landing/TradePicker.jsx';
import LandingHeader from '../components/landing/LandingHeader.jsx';
import LandingFaq from '../components/landing/LandingFaq.jsx';
import LandingFooter from '../components/landing/LandingFooter.jsx';
import FlapBoard from '../components/landing/FlapBoard.jsx';
import TiltCard from '../components/landing/TiltCard.jsx';
import ProductFacts from '../components/landing/ProductFacts.jsx';
import { TRADES } from '../components/landing/landingContent.js';
import { PLANS } from '../billing/plans.js';
import { apiClient } from '../core/apiClient.js';

/** The price a plan costs after the trial: what the backend charges, or "pending" (a hole looks like a mistake). */
const priceText = (price) => {
  if (!price) return 'Precio a confirmar';
  return `$ ${new Intl.NumberFormat('es-UY').format(price.amount)} ${price.currency}/mes`;
};

// The 21 days are the free trial of Mercado Pago (spec 35): a card is asked for and nothing is charged
// until day 22. There is no free plan to stay in: the trial is of the paid ones.
const TRIAL_DAYS = 21;
const PAID_PLANS = PLANS.filter((plan) => plan.id !== 'gratis');

const FEATURES = [
  ['Reservas con confirmación por correo', 'Tu cliente elige y recibe la confirmación al instante.'],
  ['Una página para compartir', 'Un enlace con tus servicios y tu disponibilidad real.'],
  ['Tu equipo, tus locales, tus horarios', 'Cada profesional con su agenda; cada local con su horario.'],
  ['Recordatorios antes de la cita', 'Menos ausencias, sin que escribas a nadie.'],
  ['Cada negocio con sus datos', 'Tus clientes, tus usuarios y tu plan son solo tuyos.'],
];

function Check({ className = 'text-accent' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`mt-1 h-4 w-4 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

export default function SaasSite() {
  // The prices come from the backend (they are configuration, not code). Without them the plans show with no price.
  const [prices, setPrices] = useState({});
  // The trade shown in the demo (SPEC 38). The demo remounts with each trade, so it starts over.
  const [tradeId, setTradeId] = useState(TRADES[0].id);
  const trade = TRADES.find((item) => item.id === tradeId);
  // The booking confirmed in the demo goes first on the live board (SPEC 40) until it starts over.
  const [pinned, setPinned] = useState(null);
  const pickTrade = (id) => {
    setTradeId(id);
    setPinned(null);
  };

  useEffect(() => {
    apiClient.get('/api/plans')
      .then((answer) => setPrices(Object.fromEntries((answer.plans || []).filter((item) => item.price).map((item) => [item.id, item.price]))))
      .catch(() => {});
  }, []);

  return (
    <div className="landing min-h-screen-dvh">
      <LandingHeader trialDays={TRIAL_DAYS} />
      <main>
        {/* SPEC 40: the hero is the ink band; the rest of the page stays on paper. */}
        <div className="landing-ink">
          <section className="mx-auto grid max-w-page-lg items-center gap-12 px-4 py-12 md:grid-cols-[1.2fr_1fr] md:py-20">
            <div>
              <h1 className="mb-6 font-display text-landing font-bold tracking-tight">
                Tus clientes reservan solos. Vos atendés.
              </h1>
              <p className="mb-8 max-w-xl text-md leading-loose text-text-secondary">
                Creá tu negocio, cargá tus servicios y horarios, y empezá a recibir reservas en minutos.
                Probalo {TRIAL_DAYS} días gratis: no se cobra nada hasta el día {TRIAL_DAYS + 1} y cancelás cuando quieras.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button href="/empezar">Probar {TRIAL_DAYS} días gratis</Button>
                <Button variant="secondary" href="/n/principal">Ver una demo</Button>
              </div>
            </div>
            <div id="demo" className="flex scroll-mt-24 flex-col items-center md:items-end">
              <TradePicker trades={TRADES} value={tradeId} onChange={pickTrade} />
              <TiltCard>
                <BookingDemo key={trade.id} trade={trade} onConfirm={setPinned} />
              </TiltCard>
            </div>
          </section>
          <FlapBoard pinned={pinned} />
        </div>

        <ProductFacts />

        <section id="planes" aria-label="Planes" className="mx-auto max-w-page-lg scroll-mt-24 px-4 py-12">
          <h2 className="mb-2 font-display text-2xl font-bold">Planes</h2>
          <p data-testid="trial-terms" className="mb-8 max-w-2xl text-text-secondary">
            Probás {TRIAL_DAYS} días gratis. Te pedimos una tarjeta para empezar, a través de Mercado Pago. No se cobra nada durante {TRIAL_DAYS} días.
            Cancela antes y no pagas.
          </p>
          <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2">
            {PAID_PLANS.map((plan) => {
              const featured = plan.id === 'pro';
              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-xl border p-6 ${featured ? 'border-transparent bg-(--landing-feature) text-primary-foreground shadow-accent' : 'border-border bg-bg-secondary'}`}
                >
                  {featured && (
                    <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-medium text-bg-primary">
                      El más elegido
                    </span>
                  )}
                  <h3 className={`mb-1 font-display text-xl font-bold ${featured ? 'text-primary-foreground' : ''}`}>{plan.name}</h3>
                  <p className={`mb-1 text-sm ${featured ? 'opacity-90' : 'text-text-secondary'}`}>{TRIAL_DAYS} días gratis, después</p>
                  <p className={`mb-5 text-2xl font-bold ${featured ? 'text-primary-foreground' : 'text-text-primary'}`}>{priceText(prices[plan.id])}</p>
                  <ul className={`mb-6 space-y-2 text-sm ${featured ? '' : 'text-text-secondary'}`}>
                    <li className="flex gap-2"><Check className={featured ? 'text-primary-foreground' : 'text-accent'} />{plan.limits.professionals} {plan.limits.professionals === 1 ? 'profesional' : 'profesionales'}</li>
                    <li className="flex gap-2"><Check className={featured ? 'text-primary-foreground' : 'text-accent'} />{plan.limits.locations} {plan.limits.locations === 1 ? 'local' : 'locales'}</li>
                    <li className="flex gap-2"><Check className={featured ? 'text-primary-foreground' : 'text-accent'} />{plan.limits.bookingsPerMonth} reservas al mes</li>
                    <li className="flex gap-2"><Check className={featured ? 'text-primary-foreground' : 'text-accent'} />Página pública: {plan.limits.publicPage ? 'sí' : 'no'}</li>
                    <li className="flex gap-2"><Check className={featured ? 'text-primary-foreground' : 'text-accent'} />Recordatorios: {plan.limits.reminders ? 'sí' : 'no'}</li>
                  </ul>
                  <div className="mt-auto">
                    <Button
                      href={`/empezar?plan=${plan.id}`}
                      variant={featured ? 'secondary' : 'primary'}
                      size="sm"
                      className="w-full"
                      aria-label={`Probar ${plan.name} ${TRIAL_DAYS} días gratis`}
                    >
                      Probar {TRIAL_DAYS} días gratis
                    </Button>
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

        <LandingFaq />

        <section aria-label="Empezar" className="mx-auto max-w-page-lg px-4 pb-20 pt-8">
          <div className="rounded-xl bg-(--landing-feature) px-6 py-12 text-center text-primary-foreground">
            <h2 className="mb-3 font-display text-2xl font-bold text-primary-foreground">Tu primera reserva puede llegar hoy</h2>
            <p className="mx-auto mb-6 max-w-xl text-sm leading-loose opacity-90">
              Probalo {TRIAL_DAYS} días gratis. Crear tu negocio lleva unos minutos y cancelás cuando quieras.
            </p>
            <Button href="/empezar" variant="secondary">Probar {TRIAL_DAYS} días gratis</Button>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
