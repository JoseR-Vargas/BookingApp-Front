// A sample booking anyone can try on the landing (SPEC 38). Entirely local: it never calls the
// backend and never creates a booking. The real page of a business lives under /n/<slug>.
// The notices are email only: WhatsApp was removed from the product in SPEC 26.

import { useId, useState } from 'react';

const DAYS = [
  { name: 'Lun', number: '2' },
  { name: 'Mar', number: '3' },
  { name: 'Mié', number: '4' },
  { name: 'Jue', number: '5' },
];

const INITIAL = { day: null, slot: null, step: 'choosing' };

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

function Notice({ title, children }) {
  const titleId = useId();
  return (
    <article
      aria-labelledby={titleId}
      className="rounded-lg border border-border bg-bg-primary p-4 text-sm motion-safe:animate-fade-in"
    >
      <p className="mb-1 text-xs text-text-secondary">Correo · BookingApp</p>
      <h3 id={titleId} className="mb-1 font-semibold">{title}</h3>
      {children}
    </article>
  );
}

/**
 * `trade` is one entry of TRADES. The parent remounts the demo (with `key`) to start over.
 * `onConfirm` (SPEC 40) gets the confirmed booking ({ time, service, business }), and null on restart.
 */
export default function BookingDemo({ trade, onConfirm }) {
  const [state, setState] = useState(INITIAL);
  const { day, slot, step } = state;
  const confirmed = step === 'confirmed';
  const dayLabel = day ? `${day.name} ${day.number}` : '';

  const pickDay = (picked) => setState((current) => ({ ...current, day: picked }));
  const pickSlot = (time) => setState((current) => ({ ...current, slot: time }));
  const confirm = () => {
    setState((current) => ({ ...current, step: 'confirmed' }));
    onConfirm?.({ time: slot, service: trade.service, business: trade.business });
  };
  const restart = () => {
    setState(INITIAL);
    onConfirm?.(null);
  };

  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-bg-secondary p-5 shadow-accent">
      <p className="font-display text-lg font-bold">{trade.business}</p>
      <p className="mb-4 text-sm text-text-secondary">{trade.service} · {trade.minutes} min</p>

      <div role="group" aria-label="Día" className="mb-4 grid grid-cols-4 gap-2">
        {DAYS.map((option) => {
          const pressed = day?.name === option.name;
          return (
            <button
              key={option.name}
              type="button"
              aria-pressed={pressed}
              aria-label={`${option.name} ${option.number}`}
              disabled={confirmed}
              onClick={() => pickDay(option)}
              className={`cursor-pointer rounded-lg border px-2 py-2 text-center text-sm transition-colors ${FOCUS} ${pressed ? 'border-accent text-accent' : 'border-border-subtle text-text-secondary hover:border-border'}`}
            >
              <span className="block text-xs">{option.name}</span>
              <strong className="text-base tabular-nums">{option.number}</strong>
            </button>
          );
        })}
      </div>

      <div role="group" aria-label="Horario" className="grid grid-cols-3 gap-2">
        {trade.slots.map((time) => {
          const taken = trade.taken.includes(time);
          const pressed = slot === time;
          let look = 'border-border text-text-primary hover:border-primary-line';
          if (taken) look = 'border-border-subtle text-text-muted line-through';
          if (pressed) look = 'border-primary-line bg-primary text-primary-foreground';
          return (
            <button
              key={time}
              type="button"
              aria-pressed={pressed}
              aria-label={taken ? `${time} (ocupado)` : time}
              disabled={taken || confirmed}
              onClick={() => pickSlot(time)}
              className={`cursor-pointer rounded-full border px-2 py-2 text-center text-sm tabular-nums transition-colors disabled:cursor-not-allowed ${FOCUS} ${look}`}
            >
              {time}
            </button>
          );
        })}
      </div>

      {confirmed ? (
        <button
          type="button"
          onClick={restart}
          className={`mt-5 w-full cursor-pointer rounded-full border border-border py-3 text-center text-sm font-medium ${FOCUS}`}
        >
          Probar otra vez
        </button>
      ) : (
        <button
          type="button"
          disabled={!day || !slot}
          onClick={confirm}
          className={`mt-5 w-full cursor-pointer rounded-full border border-primary-line bg-primary py-3 text-center text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
        >
          Confirmar reserva
        </button>
      )}

      <div role="status" aria-live="polite" className="mt-4 space-y-3 empty:mt-0">
        {confirmed && (
          <>
            <Notice title="Tu reserva está confirmada">
              <p className="text-text-secondary">
                {trade.service} en {trade.business}, el {dayLabel} a las <span className="tabular-nums">{slot}</span>.
              </p>
            </Notice>
            <Notice title="Recordatorio de tu turno">
              <p className="text-text-secondary">Mañana a las <span className="tabular-nums">{slot}</span> tenés tu turno.</p>
            </Notice>
          </>
        )}
      </div>
    </div>
  );
}
