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
        <Route path="activar" element={<p>activate page</p>} />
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
    // A business created by the owner stays closed until its admin accepts the invitation (spec 51).
    ['/n/sur/activar?token=abc', 'activate page'],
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

describe('TenantLayout keeps its error pages out of Google (SPEC 45)', () => {
  const answer = (status) => installMockHttp(vi.fn(async () => ({ ok: false, status, json: async () => ({ message: 'x' }) })));
  const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null;

  afterEach(() => { document.head.innerHTML = ''; });

  it('marks "not found" noindex', async () => {
    answer(404);
    renderAt('/n/sur');
    await screen.findByText('No encontramos este negocio. Revisa el enlace.');
    await waitFor(() => expect(robots()).toBe('noindex'));
  });

  it('marks "not available" noindex', async () => {
    answer(403);
    renderAt('/n/sur');
    await screen.findByText('Este negocio no está disponible en este momento.');
    await waitFor(() => expect(robots()).toBe('noindex'));
  });

  it('writes no robots while the business answers', async () => {
    const http = installMockHttp(vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ businessName: 'Sur' }) })));
    renderAt('/n/sur');
    await waitFor(() => expect(http).toHaveBeenCalled());
    expect(screen.getByText('public page')).toBeInTheDocument();
    expect(robots()).toBeNull();
  });
});
