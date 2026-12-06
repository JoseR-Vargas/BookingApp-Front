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
  installMockHttp(vi.fn(async (url, init) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    calls.push([init.method, path, init.headers && init.headers['x-platform-key'], init.body && JSON.parse(init.body)]);
    if (unauthorized) return { ok: false, status: 401, json: async () => ({ message: 'Clave de plataforma inválida o ausente.' }) };
    if (path === '/api/platform/tenants') {
      return { ok: true, status: 200, json: async () => ({ businesses }) };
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
    if (path.includes('/suspend') || path.includes('/reactivate') || path.includes('/trial') || path.includes('/plan') || path.includes('/resume')) {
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

