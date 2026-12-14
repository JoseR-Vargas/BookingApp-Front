import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import Signup from './Signup.jsx';

let calls;
let answer;

const renderPage = (url = '/empezar') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes>
      <Route path="/empezar" element={<Signup />} />
      <Route path="/n/:slug/asistente" element={<p>wizard</p>} />
    </Routes>
  </MemoryRouter>,
);

async function fill(actor, { name = 'Barbería Sur', slug } = {}) {
  await actor.type(screen.getByLabelText('Nombre del negocio'), name);
  if (slug !== undefined) {
    await actor.clear(screen.getByLabelText('Dirección de tu negocio'));
    await actor.type(screen.getByLabelText('Dirección de tu negocio'), slug);
  }
  await actor.type(screen.getByLabelText('Tu nombre'), 'Ana');
  await actor.type(screen.getByLabelText('Correo'), 'ana@sur.com');
  await actor.type(screen.getByLabelText(/Contraseña/), 'correct-horse-1');
}

beforeEach(() => {
  sessionStorage.clear();
  calls = [];
  answer = {
    ok: true,
    status: 201,
    json: async () => ({ ok: true, tenant: { slug: 'barberia-sur', name: 'Barbería Sur' }, user: { id: '1', email: 'ana@sur.com', name: 'Ana', role: 'owner' } }),
  };
  installMockHttp(vi.fn(async (url, init) => {
    calls.push([init.method, url.replace(/^https?:\/\/[^/]+/, ''), init.body && JSON.parse(init.body)]);
    return answer;
  }));
});

afterEach(() => restoreHttp());

describe('Signup page', () => {
  it('fixes the address as it is typed: capitals and spaces become lowercase and dashes', async () => {
    const actor = userEvent.setup();
    renderPage();
    await actor.type(screen.getByLabelText('Dirección de tu negocio'), 'Comercio 2160');
    expect(screen.getByLabelText('Dirección de tu negocio')).toHaveValue('comercio-2160');
    expect(screen.getByText('Tus clientes entrarán por /n/comercio-2160')).toBeInTheDocument();
  });

  it('suggests the address from the name and shows it', async () => {
    const actor = userEvent.setup();
    renderPage();
    await actor.type(screen.getByLabelText('Nombre del negocio'), 'Barbería Sur');
    expect(screen.getByLabelText('Dirección de tu negocio')).toHaveValue('barberia-sur');
    expect(screen.getByText('Tus clientes entrarán por /n/barberia-sur')).toBeInTheDocument();
  });

  it('creates the business, keeps the session of that business and goes to the wizard', async () => {
    const actor = userEvent.setup();
    renderPage();
    await fill(actor);
    await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));

    expect(await screen.findByText('wizard')).toBeInTheDocument();
    expect(calls.find((call) => call[1] === '/api/signup')).toEqual(['POST', '/api/signup', {
      businessName: 'Barbería Sur', adminName: 'Ana', email: 'ana@sur.com', password: 'correct-horse-1', slug: 'barberia-sur', planId: 'pro',
    }]);
    expect(sessionStorage.getItem('isAdmin:barberia-sur')).toBe('true');
    expect(sessionStorage.getItem('adminRole:barberia-sur')).toBe('owner');
    // No credential is kept in the browser: the session lives in its HttpOnly cookie.
    for (const store of [sessionStorage, localStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        const name = store.key(i);
        expect(name).not.toMatch(/key|password/i);
        expect(store.getItem(name)).not.toContain('correct-horse-1');
      }
    }
    expect(sessionStorage.getItem('isAdmin')).toBeNull();
  });

  it('keeps an address the visitor edited', async () => {
    const actor = userEvent.setup();
    renderPage();
    await fill(actor, { slug: 'mi-barberia' });
    await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));
    await screen.findByText('wizard');
    expect(calls.find((call) => call[1] === '/api/signup')[2].slug).toBe('mi-barberia');
  });

  it('shows the backend message and stays on the form when the address is taken', async () => {
    answer = {
      ok: false,
      status: 409,
      text: async () => JSON.stringify({ statusCode: 409, message: 'El slug "barberia-sur" ya está en uso.' }),
    };
    const actor = userEvent.setup();
    renderPage();
    await fill(actor);
    await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));

    await waitFor(() => expect(screen.getByTestId('signup-error')).toHaveTextContent('ya está en uso'));
    expect(screen.queryByText('wizard')).not.toBeInTheDocument();
    expect(sessionStorage.length).toBe(0);
  });

  describe('the trial with a card (spec 35)', () => {
    let assign;
    beforeEach(() => {
      assign = vi.fn();
      vi.stubGlobal('location', { ...window.location, assign });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('offers Pro and Negocio with the price of each, and Pro chosen', async () => {
      answer = { ok: true, status: 200, json: async () => ({ plans: [
        { id: 'gratis', price: null },
        { id: 'pro', price: { amount: 410, currency: 'UYU' } },
        { id: 'negocio', price: { amount: 610, currency: 'UYU' } },
      ] }) };
      renderPage();
      expect(await screen.findByText(/\$ 410 UYU\/mes/)).toBeInTheDocument();
      expect(screen.getByText(/\$ 610 UYU\/mes/)).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: /Pro/ })).toBeChecked();
      expect(screen.getByRole('radio', { name: /Negocio/ })).not.toBeChecked();
      expect(screen.queryByRole('radio', { name: /Gratis/ })).not.toBeInTheDocument();
    });

    it('sends the plan the visitor chose', async () => {
      const actor = userEvent.setup();
      renderPage();
      await actor.click(screen.getByRole('radio', { name: /Negocio/ }));
      await fill(actor);
      await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));
      await waitFor(() => expect(calls.find((c) => c[1] === '/api/signup')[2].planId).toBe('negocio'));
    });

    it('preselects the plan of the address (the buttons of the site of the product)', () => {
      renderPage('/empezar?plan=negocio');
      expect(screen.getByRole('radio', { name: /Negocio/ })).toBeChecked();
    });

    it('goes to Mercado Pago to authorize the card when the backend answers where', async () => {
      answer = { ok: true, status: 201, json: async () => ({
        ok: true, tenant: { slug: 'barberia-sur', name: 'Barbería Sur' }, user: { id: '1', email: 'ana@sur.com', name: 'Ana', role: 'owner' },
        checkoutUrl: 'https://www.mercadopago.com.uy/subscriptions/checkout?preapproval_id=pre_1',
      }) };
      const actor = userEvent.setup();
      renderPage();
      await fill(actor);
      await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith('https://www.mercadopago.com.uy/subscriptions/checkout?preapproval_id=pre_1'));
      expect(sessionStorage.getItem('isAdmin:barberia-sur')).toBe('true');
      expect(screen.queryByText('wizard')).not.toBeInTheDocument();
    });

    it('goes to the wizard, and does not leave, when there is no payment page', async () => {
      const actor = userEvent.setup();
      renderPage();
      await fill(actor);
      await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));
      expect(await screen.findByText('wizard')).toBeInTheDocument();
      expect(assign).not.toHaveBeenCalled();
    });

    it('says the card is asked for and nothing is charged during the 21 days', () => {
      renderPage();
      expect(screen.getByText(/pedimos tu tarjeta/i)).toBeInTheDocument();
      expect(screen.getByText(/no se cobra nada durante 21 días/i)).toBeInTheDocument();
    });
  });
});
