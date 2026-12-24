import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import VerifyEmail from './VerifyEmail.jsx';

afterEach(() => restoreHttp());

const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><VerifyEmail /></MemoryRouter>);

describe('VerifyEmail page (spec 34)', () => {
  it('confirms the email with the token of the link and sends the owner to the panel of the business', async () => {
    const seen = [];
    installMockHttp(vi.fn(async (url) => {
      seen.push(url.replace(/^https?:\/\/[^/]+/, ''));
      return { ok: true, status: 200, json: async () => ({ ok: true, slug: 'sur' }) };
    }));
    renderAt('/verificar?token=abc%20123');
    expect(await screen.findByRole('heading', { name: 'Correo confirmado' })).toBeInTheDocument();
    expect(seen).toEqual(['/api/signup/verify?token=abc%20123']);
    expect(screen.getByRole('link', { name: 'Ir a mi panel' })).toHaveAttribute('href', '/n/sur/admin');
    expect(screen.getByText(/21 días de prueba gratis/)).toBeInTheDocument();
  });

  it('says the link is not valid, with what the backend says, and where to get another', async () => {
    installMockHttp(vi.fn(async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ message: 'El enlace no es válido o ya venció. Pide uno nuevo desde tu panel.' }) })));
    renderAt('/verificar?token=nope');
    expect(await screen.findByRole('heading', { name: 'No pudimos confirmar tu correo' })).toBeInTheDocument();
    expect(screen.getByText('El enlace no es válido o ya venció. Pide uno nuevo desde tu panel.')).toBeInTheDocument();
    // SPEC 44: without a valid token the business is unknown, so the way out is the landing, not /login.
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Entrar a mi panel' })).not.toBeInTheDocument();
    screen.getAllByRole('link').forEach((link) => expect(link).not.toHaveAttribute('href', '/login'));
  });

  it('does not call the backend when the link has no token', async () => {
    const fetcher = vi.fn();
    installMockHttp(fetcher);
    renderAt('/verificar');
    expect(await screen.findByRole('heading', { name: 'No pudimos confirmar tu correo' })).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
