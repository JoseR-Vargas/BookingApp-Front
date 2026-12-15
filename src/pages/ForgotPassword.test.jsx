import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import { TenantProvider } from '../tenancy/tenant-context.jsx';
import ForgotPassword from './ForgotPassword.jsx';

const SENT = 'Si el email tiene una cuenta, te enviamos un enlace para cambiar la contraseña.';
const TOO_MANY = 'Demasiados intentos. Probá de nuevo en unos minutos.';

const renderPage = (slug = null) => render(
  <MemoryRouter initialEntries={[slug ? `/n/${slug}/recuperar` : '/recuperar']}>
    <TenantProvider slug={slug}><ForgotPassword /></TenantProvider>
  </MemoryRouter>,
);

async function ask(user, email) {
  await user.type(screen.getByLabelText('Email'), email);
  await user.click(screen.getByRole('button', { name: 'Enviar enlace' }));
}

afterEach(() => restoreHttp());

describe('ForgotPassword page (spec 42)', () => {
  it('asks for the email and links back to the login of the same business', () => {
    installMockHttp(vi.fn());
    renderPage('sur');

    expect(screen.getByRole('heading', { name: 'BookingApp' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByRole('link', { name: 'Volver a iniciar sesión' })).toHaveAttribute('href', '/n/sur/login');
  });

  it('links back to /login for the default business', () => {
    installMockHttp(vi.fn());
    renderPage();
    expect(screen.getByRole('link', { name: 'Volver a iniciar sesión' })).toHaveAttribute('href', '/login');
  });

  it.each(['ana@sur.com', 'nadie@ningun-lado.com'])('shows the 202 message for %s', async (email) => {
    const http = installMockHttp(vi.fn(async () => ({ ok: true, status: 202, json: async () => ({ message: SENT }) })));
    const user = userEvent.setup();
    renderPage('sur');

    await ask(user, email);

    expect(await screen.findByRole('status')).toHaveTextContent(SENT);
    expect(JSON.parse(http.mock.calls[0][1].body)).toEqual({ email });
  });

  it('trims the email before sending it', async () => {
    const http = installMockHttp(vi.fn(async () => ({ ok: true, status: 202, json: async () => ({ message: SENT }) })));
    const user = userEvent.setup();
    renderPage();

    await ask(user, '  ana@sur.com  ');

    expect(await screen.findByRole('status')).toHaveTextContent(SENT);
    expect(JSON.parse(http.mock.calls[0][1].body)).toEqual({ email: 'ana@sur.com' });
  });

  it('shows the 429 message and keeps the form usable', async () => {
    installMockHttp(vi.fn(async () => ({
      ok: false, status: 429, text: async () => JSON.stringify({ statusCode: 429, message: TOO_MANY }),
    })));
    const user = userEvent.setup();
    renderPage('sur');

    await ask(user, 'ana@sur.com');

    expect(await screen.findByRole('alert')).toHaveTextContent(TOO_MANY);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar enlace' })).toBeEnabled();
  });

  it('does not call the backend with something that is not an email', async () => {
    const http = installMockHttp(vi.fn());
    const user = userEvent.setup();
    renderPage();

    await ask(user, 'ana');

    expect(await screen.findByRole('alert')).toHaveTextContent('Ingresá un email válido.');
    expect(http).not.toHaveBeenCalled();
  });
});
