import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import Signup from './Signup.jsx';

let calls;
let answer;
let countries;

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
  countries = { ok: true, status: 200, json: async () => ({ countries: ['UY'] }) };
  answer = {
    ok: true,
    status: 201,
    json: async () => ({ ok: true, tenant: { slug: 'barberia-sur', name: 'Barbería Sur' }, user: { id: '1', email: 'ana@sur.com', name: 'Ana', role: 'owner' } }),
  };
  installMockHttp(vi.fn(async (url, init) => {
    calls.push([init.method, url.replace(/^https?:\/\/[^/]+/, ''), init.body && JSON.parse(init.body)]);
    return url.endsWith('/api/signup/countries') ? countries : answer;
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
      businessName: 'Barbería Sur', adminName: 'Ana', email: 'ana@sur.com', password: 'correct-horse-1', slug: 'barberia-sur',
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

  describe('the country of the business (spec 60)', () => {
    const sent = () => calls.find((call) => call[1] === '/api/signup')[2];
    const submit = (actor) => actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));

    it('asks for it when there are several, and sends the one chosen', async () => {
      countries = { ok: true, status: 200, json: async () => ({ countries: ['UY', 'AR'] }) };
      const actor = userEvent.setup();
      renderPage();
      const select = await screen.findByRole('combobox', { name: 'País' });
      expect(select).toHaveValue('');
      expect([...select.options].map((option) => option.text)).toEqual(['Elige un país', 'Uruguay', 'Argentina']);
      await actor.selectOptions(select, 'AR');
      await fill(actor);
      await submit(actor);
      await screen.findByText('wizard');
      expect(sent().country).toBe('AR');
    });

    it.each([
      ['only one is enabled', { ok: true, status: 200, json: async () => ({ countries: ['UY'] }) }],
      ['the backend does not know the route', { ok: false, status: 404, text: async () => '{}' }],
    ])('does not show the field nor send a country when %s', async (_name, response) => {
      countries = response;
      const actor = userEvent.setup();
      renderPage();
      await waitFor(() => expect(calls).toContainEqual(['GET', '/api/signup/countries', undefined]));
      await fill(actor);
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
      await submit(actor);
      await screen.findByText('wizard');
      expect(sent()).not.toHaveProperty('country');
    });
  });

  describe('the trial without a card (spec 51)', () => {
    let assign;
    beforeEach(() => {
      assign = vi.fn();
      vi.stubGlobal('location', { ...window.location, assign });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('does not offer a plan to choose, nor reads the prices of the plans', async () => {
      renderPage('/empezar?plan=negocio');
      await screen.findByLabelText('Nombre del negocio');
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(screen.queryByText('Plan que vas a probar')).not.toBeInTheDocument();
      expect(calls.some((call) => call[1] === '/api/plans')).toBe(false);
    });

    it('does not send a plan, even when the address names one', async () => {
      const actor = userEvent.setup();
      renderPage('/empezar?plan=negocio');
      await fill(actor);
      await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));
      await screen.findByText('wizard');
      expect(calls.find((call) => call[1] === '/api/signup')[2]).not.toHaveProperty('planId');
    });

    it('says the 21 days are free and with no card, and never mentions Mercado Pago', () => {
      renderPage();
      expect(screen.getByText('21 días gratis, sin tarjeta. Al terminar eliges un plan para seguir.')).toBeInTheDocument();
      expect(screen.queryByText(/pedimos tu tarjeta/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Mercado Pago/)).not.toBeInTheDocument();
    });

    it('goes to the wizard, where the email is confirmed (spec 34), and does not leave the site', async () => {
      const actor = userEvent.setup();
      renderPage();
      await fill(actor);
      await actor.click(screen.getByRole('button', { name: /Crear mi negocio/ }));
      expect(await screen.findByText('wizard')).toBeInTheDocument();
      expect(assign).not.toHaveBeenCalled();
    });

    it('still goes to the payment page when the backend runs the trial with a card (SIGNUP_TRIAL=card)', async () => {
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
  });
});
