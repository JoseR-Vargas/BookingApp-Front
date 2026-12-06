// "Plan" tab (spec 23): the current plan, its renewal and the comparison of plans. Hiring sends the owner to
// the payment page of the gateway; the backend confirms the payment by webhook and enforces every limit.

import { useCallback, useEffect, useRef, useState } from 'react';
import { PLANS, STATUS_LABELS, planName } from '../../../billing/plans.js';
import {
  cancelSubscription,
  confirmCheckout,
  getSessionState,
  resumeSubscription,
  startCheckout,
} from '../../../services/adminService.js';
import { apiClient } from '../../../core/apiClient.js';
import { toast } from '../../../ui/toast.js';
import Button from '../../ui/Button.jsx';
import Spinner from '../../ui/Spinner.jsx';
import Card from '../Card.jsx';

const yesNo = (value) => (value ? 'Sí' : 'No');

/** UYU 390 -> "$ 390 UYU por mes". */
const priceLabel = (price) => `$ ${new Intl.NumberFormat('es-UY').format(price.amount)} ${price.currency} por mes`;

// Coming back from the gateway the payment may not be confirmed yet (it arrives by webhook): ask again a few times.
const CONFIRM_EVERY_MS = 3000;
const CONFIRM_ATTEMPTS = 10;
/** What the date of the period means: when it renews, when it ends, or when the trial turns into a charge. */
const renewalLabel = (plan, onTrial) => {
  if (onTrial) return 'Tu prueba termina el ';
  if (plan.status === 'trialing' && plan.autoRenew) {
    return plan.cancelAtPeriodEnd ? 'Tu prueba termina el ' : 'Tu prueba gratis termina y se cobra el ';
  }
  return plan.cancelAtPeriodEnd ? 'Termina el ' : 'Se renueva el ';
};
const returnedFromPayment = () => new URLSearchParams(window.location.search).has('preapproval_id');
const subscriptionOfTheReturn = () => new URLSearchParams(window.location.search).get('preapproval_id') || '';
/** Mercado Pago may take a while: the owner can ask again. */
const verifyPayment = async () => {
  const result = await confirmCheckout();
  if (!result.confirmed) toast.info('Mercado Pago todavía no confirmó tu pago. Si ya autorizaste tu tarjeta, espera un minuto y vuelve a intentarlo.');
  else toast.success('¡Listo! Tu prueba gratis está activa.');
  return null;
};
const date = (iso) => new Date(iso).toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric' });

export default function PlanTab() {
  const [plan, setPlan] = useState(undefined); // undefined = loading, null = no subscription
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [prices, setPrices] = useState({});
  const [confirming, setConfirming] = useState(returnedFromPayment);
  // Born with the trial with a card and still without a plan (spec 35): the plan opens the business.
  const [planRequired, setPlanRequired] = useState(false);
  const waiting = useRef(false); // the last session said the business still waits for its plan

  const load = useCallback(async () => {
    try {
      const state = await getSessionState();
      const next = state.plan;
      setPlan(next);
      setPlanRequired(state.planRequired);
      waiting.current = Boolean(state.planRequired);
      setError('');
      return next;
    } catch (err) {
      setError(err.message);
      return undefined;
    }
  }, []);

  // Back from paying (spec 35): ask the gateway, through the backend, whether the subscription is authorized.
  // The notice of the gateway may be late or may not arrive, so the tab does not wait for it. Once, then the
  // plan is read; the polling below is the fallback.
  useEffect(() => {
    const id = subscriptionOfTheReturn();
    let alive = true;
    (async () => {
      if (id) {
        try {
          await confirmCheckout(id);
        } catch (err) {
          if (alive) toast.error(err.message);
        }
      }
      await load();
      // No id (the owner did not come back through the address that carries it, or the notice never arrived):
      // if the business is still waiting for its plan, the backend looks the payment up by itself.
      if (!id && alive && waiting.current) {
        try {
          await confirmCheckout();
          if (alive) await load();
        } catch {
          // Nothing to say: the owner can check it by hand below.
        }
      }
    })();
    return () => { alive = false; };
  }, [load]);

  // The prices come from the public catalog (no login, cacheable): the tab asks the backend once for
  // its own plan, and this one does not repeat the work of the session. A courtesy: without it the
  // plans show as before.
  useEffect(() => {
    apiClient.get('/api/plans')
      .then((state) => setPrices(Object.fromEntries((state.plans || []).filter((item) => item.price).map((item) => [item.id, item.price]))))
      .catch(() => {});
  }, []);

  // Back from paying: wait for the webhook to activate the plan.
  useEffect(() => {
    if (!confirming) return undefined;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      const next = await load();
      // Paid, or the trial of the gateway started: the notice from Mercado Pago arrived.
      const confirmed = next && next.planId !== 'gratis' && (next.status === 'active' || (next.status === 'trialing' && next.autoRenew));
      if (confirmed || attempts >= CONFIRM_ATTEMPTS) {
        setConfirming(false);
      }
    }, CONFIRM_EVERY_MS);
    return () => clearInterval(timer);
  }, [confirming, load]);

  const run = async (key, action, success) => {
    setBusy(key);
    try {
      const result = await action();
      if (result && result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      if (success) toast.success(success);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 py-12 text-center text-text-secondary">
        <p>{error}</p>
        <Button size="sm" onClick={load}>Reintentar</Button>
      </div>
    );
  }
  if (plan === undefined) {
    return (
      <div className="flex items-center justify-center gap-3 py-12 text-text-secondary">
        <Spinner />
        <span>Cargando plan...</span>
      </div>
    );
  }

  // The trial is the plan Pro for a few days (spec 33): it is hired, not "the current plan", and it
  // has nothing to cancel.
  // A trial of the gateway (it charges by itself) is a subscription like any other; the one with no gateway
  // behind it (spec 33) is only a few days of Pro.
  const onTrial = Boolean(plan) && plan.status === 'trialing' && !plan.autoRenew;
  const current = plan && !onTrial ? plan.planId : null;
  const renewing = plan && !plan.cancelAtPeriodEnd && !onTrial;
  // Cancelling while the trial of the gateway runs means nothing is ever charged: say so.
  const gatewayTrial = Boolean(plan) && plan.status === 'trialing' && plan.autoRenew;
  const cancelingTrial = gatewayTrial && !plan.cancelAtPeriodEnd;
  // The owner cancelled it: nothing will be charged, the business stays open until the trial ends.
  // What the backend does not say is the one resume everybody has.
  const resumesLeft = plan ? (plan.resumesLeft ?? 1) : 0;
  const canceledTrial = gatewayTrial && plan.cancelAtPeriodEnd;

  return (
    <div>
      {confirming && (
        <p role="status" data-testid="plan-confirming" className="mb-4 rounded-lg border border-border bg-accent-muted p-3 text-sm">
          Estamos confirmando tu pago con Mercado Pago. Esto puede tardar unos segundos.
        </p>
      )}
      <Card title="Tu plan">
        {plan ? (
          <div data-testid="plan-current" className="text-sm leading-loose">
            <p><strong>{planName(plan.planId)}</strong> · {STATUS_LABELS[plan.status] || plan.status}</p>
            {canceledTrial && plan.currentPeriodEnd && (
              <p data-testid="trial-canceled" className="my-2 rounded-lg border border-border bg-accent-muted p-3">
                Cancelaste tu prueba. No se te va a cobrar nada. Tu negocio sigue abierto hasta el {date(plan.currentPeriodEnd)}.
                Si cambias de idea antes de esa fecha, puedes reanudarla.
              </p>
            )}
            {cancelingTrial && plan.currentPeriodEnd && (
              <p data-testid="trial-explainer" className="my-2 rounded-lg border border-border bg-accent-muted p-3">
                Estás en tu prueba gratis del plan {planName(plan.planId)}. No se te cobra nada hasta el {date(plan.currentPeriodEnd)}:
                ese día pasas a pagar {prices[plan.planId] ? priceLabel(prices[plan.planId]) : 'el precio del plan'} con la tarjeta que autorizaste.
                Si no quieres seguir, puedes cancelar cuando quieras antes de esa fecha y no se te cobra nada.
              </p>
            )}
            {plan.status === 'past_due' && (
              <p role="alert" className="text-error">Tu último pago no se pudo cobrar. Tu negocio sigue funcionando; regulariza el pago para no perder el plan.</p>
            )}
            {plan.currentPeriodEnd && (
              <p>
                {renewalLabel(plan, onTrial)}
                {date(plan.currentPeriodEnd)}
              </p>
            )}
            {plan.usage && (
              <p className="text-text-secondary">
                Uso: {plan.usage.professionals} de {plan.limits.professionals} profesionales,{' '}
                {plan.usage.locations} de {plan.limits.locations} locales,{' '}
                {plan.usage.bookingsThisMonth} de {plan.limits.bookingsPerMonth} reservas este mes.
              </p>
            )}
            <div className="mt-3 flex gap-2">
              {renewing && plan.status !== 'canceled' && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy !== ''}
                  onClick={() => run('cancel', cancelSubscription, cancelingTrial ? 'Cancelaste tu prueba: no se te va a cobrar nada.' : 'La suscripción terminará al final del período')}
                >
                  {cancelingTrial ? 'Cancelar mi prueba' : 'Cancelar al final del período'}
                </Button>
              )}
              {plan.cancelAtPeriodEnd && resumesLeft > 0 && (
                <Button size="sm" disabled={busy !== ''} onClick={() => run('resume', resumeSubscription, 'Suscripción reanudada')}>
                  Reanudar
                </Button>
              )}
              {plan.cancelAtPeriodEnd && resumesLeft <= 0 && (
                <p data-testid="resume-limit" className="text-sm text-text-secondary">
                  Ya usaste tu reanudación. Si quieres seguir, contacta al administrador.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-text-secondary">{planRequired ? 'Elige un plan para empezar tu prueba de 21 días gratis. No se cobra nada hasta el día 22 y puedes cancelar antes.' : 'Todavía no contrataste un plan. Elige uno para ampliar los límites de tu negocio.'}</p>
            {planRequired && (
              <div className="mt-3">
                <p className="mb-2 text-sm">¿Ya autorizaste tu tarjeta en Mercado Pago? Toca aquí y buscamos tu pago.</p>
                <Button size="sm" variant="secondary" disabled={busy !== ''} onClick={() => run('verify', verifyPayment)}>
                  Ya pagué: verificar mi pago
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3" data-testid="plan-grid">
        {PLANS.filter((item) => item.id !== 'gratis' || current === null).map((item) => (
          <Card key={item.id} title={item.name}>
            {prices[item.id] && <p data-testid={`plan-price-${item.id}`} className="mb-2 text-lg font-bold">{priceLabel(prices[item.id])}</p>}
            <ul className="mb-4 text-sm leading-loose">
              <li>{item.limits.professionals} profesionales</li>
              <li>{item.limits.locations} {item.limits.locations === 1 ? 'local' : 'locales'}</li>
              <li>{item.limits.bookingsPerMonth} reservas al mes</li>
              <li>Página pública: {yesNo(item.limits.publicPage)}</li>
              <li>Recordatorios: {yesNo(item.limits.reminders)}</li>
            </ul>
            {item.id === current ? (
              <p className="text-sm text-accent">Tu plan actual</p>
            ) : (
              item.id !== 'gratis' && (
                <Button size="sm" disabled={busy !== ''} data-testid={`plan-choose-${item.id}`} onClick={() => run(`checkout-${item.id}`, () => startCheckout(item.id), '')}>
                  {planRequired ? `Probar 21 días gratis con ${item.name}` : `Contratar ${item.name}`}
                </Button>
              )
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
