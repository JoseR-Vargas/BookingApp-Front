import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import TenantLayout from './TenantLayout.jsx';

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/n/:slug" element={<TenantLayout />}>
        <Route index element={<p>public page</p>} />
        <Route path="login" element={<p>login page</p>} />
        <Route path="recuperar" element={<p>forgot page</p>} />
        <Route path="restablecer" element={<p>reset page</p>} />
        <Route path="admin/:section?" element={<p>panel page</p>} />
      </Route>
    </Routes>
  </MemoryRouter>,
);

afterEach(() => restoreHttp());

describe('TenantLayout when the business does not answer (spec 32)', () => {
  const notFound = () => installMockHttp(vi.fn(async () => ({ ok: false, status: 404, json: async () => ({ message: 'Negocio no encontrado' }) })));

  it('shows "not found" instead of the public page', async () => {
    notFound();
    renderAt('/n/sur');
    expect(await screen.findByText('No encontramos este negocio. Revisa el enlace.')).toBeInTheDocument();
    expect(screen.queryByText('public page')).not.toBeInTheDocument();
  });

  it('keeps the login and the panel of the owner reachable, so the owner can pay', async () => {
    notFound();
    renderAt('/n/sur/admin/config');
    expect(await screen.findByText('panel page')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/No encontramos/)).not.toBeInTheDocument());
  });

  it('keeps the login reachable', async () => {
    notFound();
    renderAt('/n/sur/login');
    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  it.each([
    ['/n/sur/recuperar', 'forgot page'],
    ['/n/sur/restablecer?token=abc', 'reset page'],
  ])('keeps %s reachable, so an owner who forgot the password can get back in (spec 42)', async (path, page) => {
    const http = notFound();
    renderAt(path);
    await waitFor(() => expect(http).toHaveBeenCalled());
    // Let the 404 of the branding settle before looking at the page.
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(screen.getByText(page)).toBeInTheDocument();
    expect(screen.queryByText(/No encontramos/)).not.toBeInTheDocument();
  });
});
