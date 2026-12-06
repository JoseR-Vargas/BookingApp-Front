import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../../../test/mockHttp.js';

vi.mock('../../../ui/toast.js', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import PlanTab from './PlanTab.jsx';
import { toast } from '../../../ui/toast.js';

let session;
let calls;
let assign;

const PRO = {
  planId: 'pro', status: 'active', currentPeriodEnd: '2030-02-15T00:00:00.000Z', cancelAtPeriodEnd: false,
  limits: { professionals: 12, locations: 2, bookingsPerMonth: 500, publicPage: true, reminders: true },
  usage: { professionals: 2, locations: 1, bookingsThisMonth: 40 },
};

beforeEach(() => {
  session = { ok: true, user: { role: 'owner' }, plan: null };
  calls = [];
  assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, assign, pathname: '/admin' });
  installMockHttp(vi.fn(async (url, init) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    calls.push([init.method, path, init.body && JSON.parse(init.body)]);
    if (path === '/api/admin/session') return { ok: true, status: 200, json: async () => session };
    if (path === '/api/plans') {
      return { ok: true, status: 200, json: async () => ({ plans: [
        { id: 'gratis', name: 'Gratis', price: null },
        { id: 'pro', name: 'Pro', price: { amount: 1390, currency: 'UYU' } },
        { id: 'negocio', name: 'Negocio', price: { amount: 990, currency: 'UYU' } },
      ], subscription: null }) };
    }
    if (path.endsWith('/checkout')) return { ok: true, status: 201, json: async () => ({ checkoutUrl: 'https://pay.example/c/1' }) };
    return { ok: true, status: 201, json: async () => ({}) };
  }));
  vi.clearAllMocks();
});

afterEach(() => {
  restoreHttp();
  vi.unstubAllGlobals();
});

describe('PlanTab', () => {
  it('offers the paid plans when the business has no subscription', async () => {
    render(<PlanTab />);
    expect(await screen.findByText(/Todavía no contrataste un plan/)).toBeInTheDocument();
    expect(screen.getByTestId('plan-choose-pro')).toBeInTheDocument();
    expect(screen.getByTestId('plan-choose-negocio')).toBeInTheDocument();
  });

  it('sends the owner to the payment page of the gateway', async () => {
    const actor = userEvent.setup();
    render(<PlanTab />);
    await actor.click(await screen.findByTestId('plan-choose-pro'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.example/c/1'));
    expect(calls).toContainEqual(['POST', '/api/admin/subscription/checkout', { planId: 'pro' }]);
  });

  it('shows the price of each paid plan in the currency of the gateway', async () => {
    render(<PlanTab />);
    expect(await screen.findByTestId('plan-price-pro')).toHaveTextContent('$ 1.390 UYU por mes');
    expect(screen.getByTestId('plan-price-negocio')).toHaveTextContent('$ 990 UYU por mes');
  });

  it('still shows the plans when the prices cannot be read', async () => {
    installMockHttp(vi.fn(async (url) => {
      const path = url.replace(/^https?:\/\/[^/]+/, '');
      if (path === '/api/admin/session') return { ok: true, status: 200, json: async () => session };
      return { ok: false, status: 500, json: async () => ({ message: 'x' }) };
    }));
    render(<PlanTab />);
    expect(await screen.findByTestId('plan-choose-pro')).toBeInTheDocument();
    expect(screen.queryByTestId('plan-price-pro')).not.toBeInTheDocument();
  });

  it('asks the backend for the plan of the business once, and takes the prices from the public catalog', async () => {
    render(<PlanTab />);
    await screen.findByTestId('plan-price-pro');
    const authenticated = calls.filter(([, path]) => path.startsWith('/api/admin/'));
    expect(authenticated.map(([method, path]) => method + ' ' + path)).toEqual(['GET /api/admin/session']);
    expect(calls.map(([method, path]) => method + ' ' + path)).toContain('GET /api/plans');
  });

  it('shows the current plan, its renewal and its usage', async () => {
    session = { ...session, plan: PRO };
    render(<PlanTab />);
    const current = await screen.findByTestId('plan-current');
    expect(current).toHaveTextContent('Pro · Activo');
    expect(current).toHaveTextContent('Se renueva el');
    expect(current).toHaveTextContent('2 de 12 profesionales');
    expect(current).toHaveTextContent('40 de 500 reservas este mes');
    expect(screen.getByText('Tu plan actual')).toBeInTheDocument();
  });

  it('cancels at the end of the period and can resume', async () => {
    const actor = userEvent.setup();
    session = { ...session, plan: PRO };
    render(<PlanTab />);
    await actor.click(await screen.findByRole('button', { name: 'Cancelar al final del período' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('La suscripción terminará al final del período'));
    expect(calls).toContainEqual(['POST', '/api/admin/subscription/cancel', undefined]);

    session = { ...session, plan: { ...PRO, cancelAtPeriodEnd: true } };
    render(<PlanTab />);
    await actor.click(await screen.findByRole('button', { name: 'Reanudar' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Suscripción reanudada'));
  });

  it('warns when the payment is overdue and the business keeps working', async () => {
    session = { ...session, plan: { ...PRO, status: 'past_due' } };
    render(<PlanTab />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu negocio sigue funcionando');
  });

  describe('coming back from the payment page', () => {
    afterEach(() => vi.useRealTimers());

    it('says the payment is being confirmed, and stops when the plan is active', async () => {
      vi.stubGlobal('location', { ...window.location, assign, pathname: '/admin', search: '?preapproval_id=pre_1' });
      vi.useFakeTimers({ shouldAdvanceTime: true });
      render(<PlanTab />);
      expect(await screen.findByTestId('plan-confirming')).toHaveTextContent('Estamos confirmando tu pago');

      // The webhook arrives: the next look finds the plan active.
      session = { ...session, plan: PRO };
      await vi.advanceTimersByTimeAsync(3100);
      await waitFor(() => expect(screen.queryByTestId('plan-confirming')).not.toBeInTheDocument());
      expect(screen.getByTestId('plan-current')).toHaveTextContent('Pro · Activo');
    });

    it('says nothing when the owner did not come from a payment', async () => {
      render(<PlanTab />);
      await screen.findByTestId('plan-choose-pro');
      expect(screen.queryByTestId('plan-confirming')).not.toBeInTheDocument();
    });
  });

  describe('during the trial (spec 33)', () => {
    const TRIAL = { ...PRO, status: 'trialing', cancelAtPeriodEnd: false, currentPeriodEnd: '2030-02-15T00:00:00.000Z' };

    it('says it is a trial of Pro, when it ends, and offers to hire both plans', async () => {
      session = { ...session, plan: TRIAL };
      render(<PlanTab />);
      const current = await screen.findByTestId('plan-current');
      expect(current).toHaveTextContent('Pro · En prueba');
      expect(current).toHaveTextContent('Tu prueba termina el');
      expect(screen.getByTestId('plan-choose-pro')).toBeInTheDocument();
      expect(screen.getByTestId('plan-choose-negocio')).toBeInTheDocument();
    });

    it('does not offer to cancel a trial: there is nothing to cancel', async () => {
      session = { ...session, plan: TRIAL };
      render(<PlanTab />);
      await screen.findByTestId('plan-current');
      expect(screen.queryByRole('button', { name: 'Cancelar al final del período' })).not.toBeInTheDocument();
      expect(screen.queryByText('Tu plan actual')).not.toBeInTheDocument();
    });

    it('keeps "Tu plan actual" and no purchase button on the plan that is paid', async () => {
      session = { ...session, plan: PRO };
      render(<PlanTab />);
      await screen.findByTestId('plan-current');
      expect(screen.getByText('Tu plan actual')).toBeInTheDocument();
      expect(screen.queryByTestId('plan-choose-pro')).not.toBeInTheDocument();
    });
  });

  describe('the trial with a card of Mercado Pago (spec 35)', () => {
    const CARD = { ...PRO, status: 'trialing', autoRenew: true, cancelAtPeriodEnd: false, currentPeriodEnd: '2030-02-15T00:00:00.000Z' };

    it('says when the trial ends and when it is charged, and keeps it as the plan of the business', async () => {
      session = { ...session, plan: CARD };
      render(<PlanTab />);
      const current = await screen.findByTestId('plan-current');
      expect(current).toHaveTextContent('Pro · En prueba');
      expect(current).toHaveTextContent('Tu prueba gratis termina y se cobra el');
      expect(screen.getByText('Tu plan actual')).toBeInTheDocument();
    });

    it('lets the owner cancel the trial, saying nothing is charged, in words that name what is cancelled', async () => {
      session = { ...session, plan: CARD };
      const actor = userEvent.setup();
      render(<PlanTab />);
      await screen.findByTestId('plan-current');
      expect(screen.queryByRole('button', { name: 'Cancelar al final del período' })).not.toBeInTheDocument();
      await actor.click(screen.getByRole('button', { name: 'Cancelar mi prueba' }));
      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Cancelaste tu prueba: no se te va a cobrar nada.'));
      expect(calls).toContainEqual(['POST', '/api/admin/subscription/cancel', undefined]);
    });

    it('stops saying it is confirming the payment once the trial is on', async () => {
      vi.stubGlobal('location', { ...window.location, assign, pathname: '/admin', search: '?preapproval_id=pre_1' });
      vi.useFakeTimers({ shouldAdvanceTime: true });
      render(<PlanTab />);
      expect(await screen.findByTestId('plan-confirming')).toBeInTheDocument();
      session = { ...session, plan: CARD };
      await vi.advanceTimersByTimeAsync(3100);
      await waitFor(() => expect(screen.queryByTestId('plan-confirming')).not.toBeInTheDocument());
      vi.useRealTimers();
    });
  });

  describe('a business that must choose its plan to open (spec 35)', () => {
    it('offers the free trial of each paid plan instead of a plain purchase', async () => {
      session = { ...session, plan: null, planRequired: true };
      render(<PlanTab />);
      expect(await screen.findByTestId('plan-choose-pro')).toHaveTextContent('Probar 21 días gratis con Pro');
      expect(screen.getByTestId('plan-choose-negocio')).toHaveTextContent('Probar 21 días gratis con Negocio');
      expect(screen.getByText(/Elige un plan para empezar tu prueba de 21 días gratis/)).toBeInTheDocument();
    });

    it('keeps the plain purchase for a business that does not need it', async () => {
      session = { ...session, plan: null };
      render(<PlanTab />);
      expect(await screen.findByTestId('plan-choose-pro')).toHaveTextContent('Contratar Pro');
    });
  });

  describe('coming back from the payment page confirms the subscription with the gateway (spec 35)', () => {
    const CARD = { ...PRO, status: 'trialing', autoRenew: true, cancelAtPeriodEnd: false, currentPeriodEnd: '2030-02-15T00:00:00.000Z' };

    it('sends the id of the subscription to the backend, once, and shows the plan', async () => {
      vi.stubGlobal('location', { ...window.location, assign, pathname: '/admin/config', search: '?preapproval_id=pre_77' });
      session = { ...session, plan: null, planRequired: true };
      installMockHttp(vi.fn(async (url, init) => {
        const path = url.replace(/^https?:\/\/[^/]+/, '');
        calls.push([init.method, path, init.body && JSON.parse(init.body)]);
        if (path === '/api/admin/session') return { ok: true, status: 200, json: async () => session };
        if (path === '/api/admin/subscription/confirm') {
          session = { ...session, plan: CARD, planRequired: false };
          return { ok: true, status: 200, json: async () => ({ confirmed: true, plans: [], subscription: CARD }) };
        }
        return { ok: true, status: 200, json: async () => ({ plans: [] }) };
      }));
      render(<PlanTab />);
      expect(await screen.findByText('Tu plan actual')).toBeInTheDocument();
      expect(calls.filter(([, path]) => path === '/api/admin/subscription/confirm')).toEqual([
        ['POST', '/api/admin/subscription/confirm', { preapprovalId: 'pre_77' }],
      ]);
    });

    it('does not call it when the owner did not come from a payment', async () => {
      render(<PlanTab />);
      await screen.findByTestId('plan-choose-pro');
      expect(calls.some(([, path]) => path === '/api/admin/subscription/confirm')).toBe(false);
    });

    it('says what the backend answers when it cannot confirm, and keeps the plans to choose from', async () => {
      vi.stubGlobal('location', { ...window.location, assign, pathname: '/admin/config', search: '?preapproval_id=pre_77' });
      installMockHttp(vi.fn(async (url) => {
        const path = url.replace(/^https?:\/\/[^/]+/, '');
        if (path === '/api/admin/session') return { ok: true, status: 200, json: async () => ({ ...session, planRequired: true }) };
        if (path === '/api/admin/subscription/confirm') {
          return { ok: false, status: 403, text: async () => JSON.stringify({ message: 'Esa suscripción no pertenece a este negocio.' }) };
        }
        return { ok: true, status: 200, json: async () => ({ plans: [] }) };
      }));
      render(<PlanTab />);
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Esa suscripción no pertenece a este negocio.'));
      expect(await screen.findByTestId('plan-choose-pro')).toBeInTheDocument();
    });
  });

  describe('finding the payment by itself, with no id and no notice (spec 35)', () => {
    const CARD = { ...PRO, status: 'trialing', autoRenew: true, cancelAtPeriodEnd: false, currentPeriodEnd: '2030-02-15T00:00:00.000Z' };
    const gateway = (confirmedAnswer) => installMockHttp(vi.fn(async (url, init) => {
      const path = url.replace(/^https?:\/\/[^/]+/, '');
      calls.push([init.method, path, init.body && JSON.parse(init.body)]);
      if (path === '/api/admin/session') return { ok: true, status: 200, json: async () => session };
      if (path === '/api/admin/subscription/confirm') {
        if (confirmedAnswer) session = { ...session, plan: CARD, planRequired: false };
        return { ok: true, status: 200, json: async () => ({ confirmed: confirmedAnswer, subscription: confirmedAnswer ? CARD : null }) };
      }
      return { ok: true, status: 200, json: async () => ({ plans: [] }) };
    }));

    it('asks the backend by itself, without an id, when the business still has no plan, and shows the trial', async () => {
      session = { ...session, plan: null, planRequired: true };
      gateway(true);
      render(<PlanTab />);
      expect(await screen.findByTestId('plan-current')).toBeInTheDocument();
      expect(calls).toContainEqual(['POST', '/api/admin/subscription/confirm', {}]);
    });

    it('does not ask when the business already has a plan', async () => {
      session = { ...session, plan: PRO };
      render(<PlanTab />);
      await screen.findByTestId('plan-current');
      expect(calls.some(([, path]) => path === '/api/admin/subscription/confirm')).toBe(false);
    });

    it('lets the owner check the payment by hand, and says when Mercado Pago has not confirmed it', async () => {
      session = { ...session, plan: null, planRequired: true };
      gateway(false);
      const actor = userEvent.setup();
      render(<PlanTab />);
      await actor.click(await screen.findByRole('button', { name: 'Ya pagué: verificar mi pago' }));
      await waitFor(() => expect(toast.info).toHaveBeenCalledWith(expect.stringContaining('todavía no confirmó')));
    });

    it('tells the owner on the trial, in plain words, that nothing is charged until the date and that it can be cancelled', async () => {
      session = { ...session, plan: CARD };
      render(<PlanTab />);
      const box = await screen.findByTestId('trial-explainer');
      expect(box).toHaveTextContent('Estás en tu prueba gratis');
      expect(box).toHaveTextContent('No se te cobra nada hasta el');
      expect(box).toHaveTextContent('puedes cancelar cuando quieras');
    });

    it('once the trial is cancelled it says so, that nothing will be charged, and offers to undo it', async () => {
      session = { ...session, plan: { ...CARD, cancelAtPeriodEnd: true } };
      render(<PlanTab />);
      const box = await screen.findByTestId('trial-canceled');
      expect(box).toHaveTextContent('Cancelaste tu prueba');
      expect(box).toHaveTextContent('No se te va a cobrar nada');
      expect(box).toHaveTextContent('Tu negocio sigue abierto hasta el');
      expect(screen.queryByTestId('trial-explainer')).not.toBeInTheDocument();
      expect(screen.queryByText(/se cobra el/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cancelar mi prueba' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reanudar' })).toBeInTheDocument();
    });

    it('offers Reanudar while the owner still has a resume left', async () => {
      session = { ...session, plan: { ...CARD, cancelAtPeriodEnd: true, resumesLeft: 1 } };
      render(<PlanTab />);
      expect(await screen.findByRole('button', { name: 'Reanudar' })).toBeEnabled();
    });

    it('with no resume left it says to contact the administrator and offers no Reanudar (spec 36)', async () => {
      session = { ...session, plan: { ...CARD, cancelAtPeriodEnd: true, resumesLeft: 0 } };
      render(<PlanTab />);
      const notice = await screen.findByTestId('resume-limit');
      expect(notice).toHaveTextContent('Ya usaste tu reanudación. Si quieres seguir, contacta al administrador.');
      expect(screen.queryByRole('button', { name: 'Reanudar' })).not.toBeInTheDocument();
    });

    it('a paid plan that cancels at the end of the period follows the same rule', async () => {
      session = { ...session, plan: { ...PRO, cancelAtPeriodEnd: true, resumesLeft: 0 } };
      render(<PlanTab />);
      expect(await screen.findByTestId('resume-limit')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reanudar' })).not.toBeInTheDocument();
    });

    it('shows no trial explainer for a plan that is already charged', async () => {
      session = { ...session, plan: PRO };
      render(<PlanTab />);
      await screen.findByTestId('plan-current');
      expect(screen.queryByTestId('trial-explainer')).not.toBeInTheDocument();
    });
  });
});
