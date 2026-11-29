import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../../test/mockHttp.js';

vi.mock('../../ui/toast.js', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import OwnerBusinessesPage from './OwnerBusinessesPage.jsx';
import OwnerLogin from './OwnerLogin.jsx';

let calls;
let session; // the owner of the live session, or null

beforeEach(() => {
  calls = [];
  session = null;
  installMockHttp(vi.fn(async (url, init) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    calls.push([init.method, path, init.body && JSON.parse(init.body)]);
    if (path === '/api/owner/session' && init.method === 'GET') {
      return session
        ? { ok: true, status: 200, json: async () => ({ ok: true, owner: session }) }
        : { ok: false, status: 401, json: async () => ({ message: 'La sesión no es válida o venció.' }) };
    }
    if (path === '/api/owner/session' && init.method === 'POST') {
      session = { id: 'o1', email: 'owner@example.com' };
      return { ok: true, status: 200, json: async () => ({ ok: true, owner: { id: 'o1', email: 'owner@example.com' } }) };
    }
    if (path === '/api/owner/session' && init.method === 'DELETE') {
      session = null;
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (path === '/api/platform/tenants') return { ok: true, status: 200, json: async () => ({ businesses: [] }) };
    if (path === '/api/platform/metrics') {
      return { ok: true, status: 200, json: async () => ({ businesses: { total: 0, active: 0, inTrial: 0, suspended: 0 }, bookings: { today: 0, thisMonth: 0 } }) };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  }));
});
afterEach(() => restoreHttp());

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/owner" element={<OwnerLogin />} />
      <Route path="/owner/negocios" element={<OwnerBusinessesPage />} />
    </Routes>
  </MemoryRouter>,
);

describe('the dashboard of the owner (spec 27)', () => {
  it('shows the login to a visitor with no session', async () => {
    renderAt('/owner');
    expect(await screen.findByLabelText('Correo')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
  });

  it('sends a visitor with no session away from the businesses to the login', async () => {
    renderAt('/owner/negocios');
    expect(await screen.findByLabelText('Correo')).toBeInTheDocument();
    expect(calls.some(([, path]) => path === '/api/platform/tenants')).toBe(false);
  });

  it('logs in and lands in the businesses', async () => {
    const actor = userEvent.setup();
    renderAt('/owner');
    await actor.type(await screen.findByLabelText('Correo'), 'owner@example.com');
    await actor.type(screen.getByLabelText('Contraseña'), 'a-long-owner-password');
    await actor.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() => expect(calls).toContainEqual(['POST', '/api/owner/session', { email: 'owner@example.com', password: 'a-long-owner-password' }]));
    expect(await screen.findByRole('heading', { name: 'Negocios de la plataforma' })).toBeInTheDocument();
  });

  it('goes straight to the businesses when the session is already open, and shows who it is', async () => {
    session = { id: 'o1', email: 'owner@example.com' };
    renderAt('/owner');
    expect(await screen.findByTestId('owner-email')).toHaveTextContent('owner@example.com');
  });

  it('closes the session and returns to the login', async () => {
    session = { id: 'o1', email: 'owner@example.com' };
    const actor = userEvent.setup();
    renderAt('/owner/negocios');
    await actor.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByLabelText('Correo')).toBeInTheDocument();
    expect(calls).toContainEqual(['DELETE', '/api/owner/session', undefined]);
  });
});
