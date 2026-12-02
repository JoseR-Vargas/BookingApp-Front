import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import FakeCheckout from './FakeCheckout.jsx';

let mock;

beforeEach(() => {
  mock = installMockHttp(vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, outcome: 'processed' }) })));
});
afterEach(() => restoreHttp());

const renderPage = () => render(
  <MemoryRouter initialEntries={['/plan/fake-checkout?payment=fake_pay_sur_pro&tenant=sur&plan=pro']}>
    <Routes>
      <Route path="/plan/fake-checkout" element={<FakeCheckout />} />
      <Route path="/n/:slug/admin" element={<p>panel</p>} />
    </Routes>
  </MemoryRouter>,
);

describe('FakeCheckout (development only)', () => {
  it('pays through the backend of the app, not through the address of the page, naming the business', async () => {
    renderPage();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Confirmar el pago' }));

    expect(await screen.findByText('panel')).toBeInTheDocument();
    const [url, init] = mock.mock.calls[0];
    // The backend (localhost:3000 in development), never `/api` of the dev server of the page.
    expect(url).toMatch(/^https?:\/\/[^/]+\/api\/admin\/subscription\/fake-checkout$/);
    expect(url).not.toMatch(/:5173\//);
    expect(init.method).toBe('POST');
    expect(init.headers['X-Tenant']).toBe('sur');
    expect(JSON.parse(init.body)).toEqual({ plan: 'pro', tenant: 'sur' });
  });

  it('shows the message of the backend when it refuses', async () => {
    installMockHttp(vi.fn(async () => ({ ok: false, status: 403, text: async () => JSON.stringify({ message: 'No tienes permiso.' }) })));
    renderPage();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Confirmar el pago' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso.'));
  });
});
