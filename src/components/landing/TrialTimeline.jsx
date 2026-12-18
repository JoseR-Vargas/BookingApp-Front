// The free trial as three days (SPEC 39), inside the trial terms of the plans (SPEC 35). The plain
// sentence about the card stays: the timeline explains it, it does not replace it.

import { TRIAL_STEPS } from './landingContent.js';

export default function TrialTimeline({ trialDays, steps = TRIAL_STEPS }) {
  return (
    <div data-testid="trial-terms" className="mb-8">
      <p className="mb-6 max-w-2xl text-text-secondary">
        Probás {trialDays} días gratis. Te pedimos una tarjeta para empezar, a través de Mercado Pago. No se cobra nada durante {trialDays} días.
        Cancela antes y no pagas.
      </p>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step) => (
          <li key={step.day} className="rounded-xl border border-border bg-bg-secondary p-4">
            <p className="mb-1 font-display text-lg font-bold tabular-nums text-accent">Día {step.day}</p>
            <p className="font-semibold">{step.title}</p>
            <p className="text-sm text-text-secondary">{step.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
