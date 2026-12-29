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
import HowItWorks from '../components/landing/HowItWorks.jsx';
import AgendaDay from '../components/landing/AgendaDay.jsx';
import TrialTimeline from '../components/landing/TrialTimeline.jsx';
import PlansTable from '../components/landing/PlansTable.jsx';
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
          {/* SPEC 49: on the phone the demo comes before the buttons; on desktop the buttons stay under the text. */}
          <section className="mx-auto grid max-w-page-lg gap-10 px-4 py-12 md:grid-cols-[1.2fr_1fr] md:gap-x-12 md:gap-y-8 md:py-20">
            <div className="md:col-start-1 md:row-start-1 md:self-end">
              {/* SPEC 45: the phrases people search, as visible text above the brand headline. */}
              <p className="mb-3 text-sm font-semibold tracking-wide text-accent">Sistema de reservas y agenda de turnos online</p>
              <h1 className="mb-6 font-display text-landing font-bold tracking-tight">
                Reservas de citas online para tu negocio
              </h1>
              <p className="max-w-xl text-md leading-loose text-text-secondary">
                Tus clientes eligen el servicio, el día y la hora desde tu página, y el turno queda en tu agenda.
                Probalo {TRIAL_DAYS} días gratis: no se cobra nada hasta el día {TRIAL_DAYS + 1} y cancelás cuando quieras.
              </p>
            </div>
            <div
              id="demo"
              role="region"
              aria-labelledby="demo-title"
              className="flex scroll-mt-24 flex-col items-center md:col-start-2 md:row-span-2 md:row-start-1 md:items-end md:self-center"
            >
              <div className="mb-4 w-full max-w-sm text-center md:text-left">
                <h2 id="demo-title" className="font-display text-lg font-bold">Así reserva un cliente tuyo</h2>
                <p className="mt-1 text-sm text-text-secondary">Probalo: elegí un rubro, un día y un horario.</p>
              </div>
              <TradePicker trades={TRADES} value={tradeId} onChange={pickTrade} />
              <TiltCard>
                <BookingDemo key={trade.id} trade={trade} onConfirm={setPinned} />
              </TiltCard>
            </div>
            <div className="flex flex-wrap gap-3 md:col-start-1 md:row-start-2 md:self-start">
              <Button href="/empezar">Probar {TRIAL_DAYS} días gratis</Button>
              <Button variant="secondary" href="/n/principal">Ver una demo</Button>
            </div>
          </section>
          <FlapBoard pinned={pinned} />
        </div>

        <ProductFacts />

        <HowItWorks />

        <section id="planes" aria-label="Planes" className="mx-auto max-w-page-lg scroll-mt-24 px-4 py-12">
          <h2 className="mb-2 font-display text-2xl font-bold">Planes</h2>
          <TrialTimeline trialDays={TRIAL_DAYS} />
          <PlansTable plans={PAID_PLANS} priceOf={(id) => priceText(prices[id])} trialDays={TRIAL_DAYS} />
        </section>

        <AgendaDay />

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
