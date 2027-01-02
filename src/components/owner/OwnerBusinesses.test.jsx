import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../../test/mockHttp.js';

vi.mock('../../ui/toast.js', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from '../../ui/toast.js';
import OwnerBusinesses from './OwnerBusinesses.jsx';

const business = (overrides) => ({
  id: 'b1', slug: 'sur', name: 'Barbería Sur', status: 'active', isDefault: false,
  plan: { id: 'pro', name: 'Pro' }, subscriptionStatus: 'active',
  trial: { endsAt: '2030-01-01T00:00:00.000Z', daysLeft: 9 },
  bookingsThisMonth: 12, storage: { usedBytes: 1048576, quotaBytes: 52428800 },
  lastUseAt: '2026-11-25T09:00:00.000Z', ...overrides,
});

let calls;
let answer;
let businesses;
let unauthorized;
let created;
let countryError;

const renderBusinesses = () => render(
  <MemoryRouter initialEntries={['/owner/negocios']}>
    <Routes>
      <Route path="/owner/negocios" element={<OwnerBusinesses />} />
      <Route path="/owner" element={<p>login del dueño</p>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
    calls = [];
  answer = null;
  businesses = [business()];
  unauthorized = false;
  countryError = null;
  created = { status: 201, body: { tenant: { id: 'b2', slug: 'norte', name: 'Barbería Norte' }, invitationSent: true } };
  installMockHttp(vi.fn(async (url, init) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    calls.push([init.method, path, init.headers && init.headers['x-platform-key'], init.body && JSON.parse(init.body)]);
    if (unauthorized) return { ok: false, status: 401, json: async () => ({ message: 'Clave de plataforma inválida o ausente.' }) };
    if (path === '/api/platform/tenants' && init.method === 'POST') {
      return created.status < 300
        ? { ok: true, status: created.status, json: async () => created.body }
        : { ok: false, status: created.status, text: async () => JSON.stringify({ statusCode: created.status, message: created.body.message }) };
    }
    if (path === '/api/platform/tenants') {
      return { ok: true, status: 200, json: async () => ({ businesses }) };
    }
    if (path.endsWith('/invitation')) {
      return { ok: true, status: 201, json: async () => ({ invitationSent: true }) };
    }
    if (path === '/api/platform/metrics') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          businesses: { total: 5, active: 4, inTrial: 2, suspended: 1 },
          bookings: { today: 7, thisMonth: 42 },
          estimatedRevenueByPlan: [{ planId: 'pro', subscriptions: 3 }],
        }),
      };
    }
    if (path.includes('/suspend') || path.includes('/reactivate') || path.includes('/trial') || path.includes('/plan') || path.includes('/resume') || path.endsWith('/country')) {
      if (countryError) return { ok: false, status: 409, text: async () => JSON.stringify({ statusCode: 409, message: countryError }) };
      return { ok: true, status: 200, json: async () => ({ business: business() }) };
    }
    return { ok: true, status: 200, json: async () => answer };
  }));
});

afterEach(() => restoreHttp());

describe('OwnerBusinesses', () => {
  it('sends the request with no platform key: the cookie of the owner session opens it', async () => {
    renderBusinesses();
    await screen.findByText('Barbería Sur');
    expect(calls[0][2]).toBeUndefined();
  });

  it('goes back to the login of the owner when the session is over (401)', async () => {
    unauthorized = true;
    renderBusinesses();
    expect(await screen.findByText('login del dueño')).toBeInTheDocument();
  });

  it('lists the businesses and the metrics', async () => {
    renderBusinesses();
    expect(await screen.findByText('Barbería Sur')).toBeInTheDocument();
    expect(screen.getByText('/n/sur')).toBeInTheDocument();
    expect(screen.getByTestId('platform-metrics')).toHaveTextContent('42');
      });

  it('deletes a business only when the slug is confirmed', async () => {
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue('sur');
    renderBusinesses();
    const button = await screen.findByTestId('platform-delete-sur');
    await userEvent.setup().click(button);

    expect(calls).toContainEqual(['DELETE', '/api/platform/tenants/b1', undefined, { confirm: 'sur' }]);
    prompt.mockRestore();
  });

  it('does not delete anything when the confirmation is cancelled', async () => {
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null);
    renderBusinesses();
    await userEvent.setup().click(await screen.findByTestId('platform-delete-sur'));

    expect(calls.filter((call) => call[0] === 'DELETE')).toHaveLength(0);
    prompt.mockRestore();
  });

  it('does not offer the deletion of the business that answers by default', async () => {
    businesses = [business({ isDefault: true })];
    renderBusinesses();
    await screen.findByText('Barbería Sur');
    expect(screen.queryByTestId('platform-delete-sur')).not.toBeInTheDocument();
  });

  it('suspends a business', async () => {
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Suspender' }));
    await waitFor(() => expect(calls).toContainEqual(['POST', '/api/platform/tenants/b1/suspend', undefined, undefined]));
  });

  it('lets the owner give a business one more resume of its cancellation (spec 36)', async () => {
    answer = { business: business(), breakdown: { professionals: [], services: [], locations: [], catalog: { professionals: 0, services: 0, locations: 0 } } };
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Barbería Sur' }));
    await actor.click(await screen.findByRole('button', { name: 'Permitir reanudar otra vez' }));
    await waitFor(() => expect(calls).toContainEqual(['POST', '/api/platform/tenants/b1/resume', undefined, undefined]));
  });

  it('has a visible button to open the details of each business', async () => {
    answer = { business: business(), breakdown: { professionals: [], services: [], locations: [], catalog: { professionals: 0, services: 0, locations: 0 } } };
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByTestId('platform-detail-sur'));
    expect(await screen.findByTestId('platform-detail')).toHaveTextContent('Barbería Sur');
    expect(calls).toContainEqual(['GET', '/api/platform/tenants/b1', undefined, undefined]);
  });

  it('after an action it reloads the business that is open, by its own id (it asked for "undefined" and said "Negocio no encontrado")', async () => {
    toast.error.mockClear();
    answer = { business: business(), breakdown: { professionals: [], services: [], locations: [], catalog: { professionals: 0, services: 0, locations: 0 } } };
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByTestId('platform-detail-sur'));
    await actor.click(await screen.findByRole('button', { name: 'Permitir reanudar otra vez' }));
    await waitFor(() => expect(calls).toContainEqual(['POST', '/api/platform/tenants/b1/resume', undefined, undefined]));
    await waitFor(() => expect(calls.filter((call) => call[0] === 'GET' && call[1] === '/api/platform/tenants/b1')).toHaveLength(2));
    expect(calls.some((call) => call[1].includes('undefined'))).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
  });
});

const detail = (overrides) => ({
  business: business(),
  breakdown: { professionals: [], services: [], locations: [], catalog: { professionals: 0, services: 0, locations: 0 } },
  ...overrides,
});

async function fillNewBusiness(actor) {
  await actor.type(screen.getByLabelText('Nombre del negocio'), 'Barbería Norte');
  await actor.type(screen.getByLabelText('Nombre del admin'), 'Bruno');
  await actor.type(screen.getByLabelText('Correo del admin'), 'bruno@norte.com');
  await actor.selectOptions(screen.getByRole('combobox', { name: 'País' }), 'AR');
}

describe('OwnerBusinesses: the owner adds a business (spec 51)', () => {
  beforeEach(() => {
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it('opens a form with the fields of the sign-up, without password nor plan', async () => {
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Agregar negocio' }));

    const form = screen.getByRole('form', { name: 'Agregar negocio' });
    expect(form).toContainElement(screen.getByLabelText('Nombre del negocio'));
    expect(screen.getByLabelText('Dirección del negocio')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre del admin')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo del admin')).toHaveAttribute('type', 'email');
    expect(form.querySelector('input[type="password"]')).toBeNull();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('suggests the address from the name, as the sign-up does', async () => {
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Agregar negocio' }));
    await actor.type(screen.getByLabelText('Nombre del negocio'), 'Barbería Norte');
    expect(screen.getByLabelText('Dirección del negocio')).toHaveValue('barberia-norte');
  });

  it('creates the business, says the invitation was sent and lists the businesses again', async () => {
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Agregar negocio' }));
    await fillNewBusiness(actor);
    await actor.click(screen.getByRole('button', { name: 'Crear negocio' }));

    await waitFor(() => expect(calls).toContainEqual(['POST', '/api/platform/tenants', undefined, {
      businessName: 'Barbería Norte', slug: 'barberia-norte', adminName: 'Bruno', email: 'bruno@norte.com', country: 'AR',
    }]));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Negocio creado. Le enviamos la invitación a bruno@norte.com.'));
    await waitFor(() => expect(calls.filter((call) => call[0] === 'GET' && call[1] === '/api/platform/tenants')).toHaveLength(2));
    expect(screen.queryByRole('form', { name: 'Agregar negocio' })).not.toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('says when the business was created but the invitation could not be sent', async () => {
    created = { status: 201, body: { tenant: { id: 'b2', slug: 'norte', name: 'Barbería Norte' }, invitationSent: false } };
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Agregar negocio' }));
    await fillNewBusiness(actor);
    await actor.click(screen.getByRole('button', { name: 'Crear negocio' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      'Negocio creado, pero no pudimos enviar la invitación. Ábrelo y usa "Reenviar invitación".',
    ));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each([
    [409, 'Este correo ya usó su prueba gratis.'],
    [400, 'Usa un correo real: no aceptamos correos temporales.'],
    [409, 'El slug "barberia-norte" ya está en uso.'],
  ])('on %i shows the message of the backend in the form and keeps it filled', async (status, message) => {
    created = { status, body: { message } };
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByRole('button', { name: 'Agregar negocio' }));
    await fillNewBusiness(actor);
    await actor.click(screen.getByRole('button', { name: 'Crear negocio' }));

    expect(await screen.findByTestId('owner-create-error')).toHaveTextContent(message);
    expect(screen.getByLabelText('Correo del admin')).toHaveValue('bruno@norte.com');
    expect(calls.filter((call) => call[0] === 'GET' && call[1] === '/api/platform/tenants')).toHaveLength(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows the pending invitation with its deadline and resends it', async () => {
    answer = detail({ invitation: { pending: true, expiresAt: '2027-01-06T12:00:00.000Z' } });
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByTestId('platform-detail-sur'));

    const panel = await screen.findByTestId('platform-detail');
    const expected = new Date('2027-01-06T12:00:00.000Z').toLocaleDateString('es-UY', { day: 'numeric', month: 'short', year: 'numeric' });
    expect(panel).toHaveTextContent(`Invitación pendiente (vence el ${expected})`);

    await actor.click(screen.getByRole('button', { name: 'Reenviar invitación' }));
    await waitFor(() => expect(calls).toContainEqual(['POST', '/api/platform/tenants/b1/invitation', undefined, undefined]));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Invitación reenviada'));
  });

  it('shows nothing about the invitation once it was accepted', async () => {
    answer = detail({ invitation: { pending: false, expiresAt: null } });
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByTestId('platform-detail-sur'));

    const panel = await screen.findByTestId('platform-detail');
    expect(panel).not.toHaveTextContent('Invitación pendiente');
    expect(screen.queryByRole('button', { name: 'Reenviar invitación' })).not.toBeInTheDocument();
  });
});

describe('OwnerBusinesses: the country of a business (spec 60)', () => {
  const openDetail = async (over) => {
    answer = detail({ business: business(over) });
    const actor = userEvent.setup();
    renderBusinesses();
    await actor.click(await screen.findByTestId('platform-detail-sur'));
    await screen.findByTestId('platform-detail');
    return actor;
  };
  const country = () => screen.getByRole('combobox', { name: 'País del negocio' });
  const change = () => screen.getByRole('button', { name: 'Cambiar país' });

  beforeEach(() => {
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it('shows the country and changes it', async () => {
    const actor = await openDetail({ country: 'UY' });
    expect(country()).toHaveValue('UY');
    expect(change()).toBeDisabled();

    await actor.selectOptions(country(), 'AR');
    await actor.click(change());
    await waitFor(() => expect(calls).toContainEqual(['PATCH', '/api/platform/tenants/b1/country', undefined, { country: 'AR' }]));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('País cambiado'));
  });

  it('shows the message of the backend when the business has bookings', async () => {
    countryError = 'No se puede cambiar el país: el negocio ya tiene reservas.';
    const actor = await openDetail({ country: 'UY' });
    await actor.selectOptions(country(), 'AR');
    await actor.click(change());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(countryError));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows nothing about the country on a backend that does not send it', async () => {
    await openDetail();
    expect(screen.queryByRole('combobox', { name: 'País del negocio' })).not.toBeInTheDocument();
  });
});
