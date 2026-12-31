import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import { TenantProvider } from '../tenancy/tenant-context.jsx';
import ActivateAccount from './ActivateAccount.jsx';

const TOKEN = 'aW52aXRhdGlvbi10b2tlbi0zMi1ieXRlcy14eXo';
const DONE = 'Listo. Ya puedes entrar a tu negocio.';
const BAD_LINK = 'El enlace no es válido o ya venció. Pide uno nuevo al administrador de BookingApp.';
const TOO_SHORT = 'La contraseña debe tener al menos 10 caracteres.';
const MISMATCH = 'Las contraseñas no coinciden.';
const GOOD = 'una-clave-larga';

const renderPage = ({ slug = 'sur', query = `?token=${TOKEN}` } = {}) => render(
  <MemoryRouter initialEntries={[`/n/${slug}/activar${query}`]}>
    <TenantProvider slug={slug}>
      <Routes>
        <Route path={`/n/${slug}/activar`} element={<ActivateAccount />} />
        <Route path={`/n/${slug}/login`} element={<p>login page</p>} />
      </Routes>
    </TenantProvider>
  </MemoryRouter>,
);

async function submit(user, password, confirm = password) {
  await user.type(screen.getByLabelText('Contraseña'), password);
  await user.type(screen.getByLabelText('Repite la contraseña'), confirm);
  await user.click(screen.getByRole('button', { name: 'Crear contraseña' }));
}

const answer = (status, message) => (status < 300
  ? { ok: true, status, json: async () => ({ message }) }
  : { ok: false, status, text: async () => JSON.stringify({ statusCode: status, message }) });

let setItem;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setItem = vi.spyOn(Storage.prototype, 'setItem');
});

afterEach(() => {
  restoreHttp();
  window.history.pushState({}, '', '/');
  vi.restoreAllMocks();
});

describe('ActivateAccount page (spec 51)', () => {
  it('asks for the password twice', () => {
    installMockHttp(vi.fn());
    renderPage();

    expect(screen.getByRole('heading', { name: 'BookingApp' })).toBeInTheDocument();
    expect(screen.getByText('Activa tu negocio')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByLabelText('Repite la contraseña')).toHaveAttribute('autocomplete', 'new-password');
  });

  it('blocks a password shorter than 10 characters before sending', async () => {
    const http = installMockHttp(vi.fn());
    const user = userEvent.setup();
    renderPage();

    await submit(user, '123456789');

    expect(await screen.findByRole('alert')).toHaveTextContent(TOO_SHORT);
    expect(http).not.toHaveBeenCalled();
  });

  it('blocks two passwords that do not match before sending', async () => {
    const http = installMockHttp(vi.fn());
    const user = userEvent.setup();
    renderPage();

    await submit(user, GOOD, `${GOOD}x`);

    expect(await screen.findByRole('alert')).toHaveTextContent(MISMATCH);
    expect(http).not.toHaveBeenCalled();
  });

  it('on 200 sends token and password to the business, says it is ready and leads to its login', async () => {
    // The HTTP client names the business from the address of the browser (spec 19).
    window.history.pushState({}, '', `/n/sur/activar?token=${TOKEN}`);
    const http = installMockHttp(vi.fn(async () => answer(200, 'Invitación aceptada.')));
    const user = userEvent.setup();
    renderPage({ slug: 'sur' });

    await submit(user, GOOD);

    expect(await screen.findByRole('status')).toHaveTextContent(DONE);
    const [url, init] = http.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(url).toMatch(/\/api\/admin\/invitation\/accept$/);
    expect(init.headers['X-Tenant']).toBe('sur');
    expect(JSON.parse(init.body)).toEqual({ token: TOKEN, password: GOOD });
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ir a iniciar sesión' }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('on 400 shows the message of the backend and keeps the form', async () => {
    installMockHttp(vi.fn(async () => answer(400, BAD_LINK)));
    const user = userEvent.setup();
    renderPage();

    await submit(user, GOOD);

    expect(await screen.findByRole('alert')).toHaveTextContent(BAD_LINK);
    expect(screen.queryByRole('button', { name: 'Ir a iniciar sesión' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Pedir un enlace nuevo' })).not.toBeInTheDocument();
  });

  it('on a 400 with no message of its own says the link is not valid', async () => {
    installMockHttp(vi.fn(async () => ({ ok: false, status: 400, text: async () => '' })));
    const user = userEvent.setup();
    renderPage();

    await submit(user, GOOD);

    expect(await screen.findByRole('alert')).toHaveTextContent(BAD_LINK);
  });

  it('without a token says the link is not valid and sends nothing', () => {
    const http = installMockHttp(vi.fn());
    renderPage({ query: '' });

    expect(screen.getByRole('alert')).toHaveTextContent(BAD_LINK);
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();
    expect(http).not.toHaveBeenCalled();
  });

  it('never writes the token to localStorage or sessionStorage', async () => {
    installMockHttp(vi.fn(async () => answer(200, DONE)));
    const user = userEvent.setup();
    renderPage();

    await submit(user, GOOD);
    await screen.findByRole('status');

    for (const [name, value] of setItem.mock.calls) {
      expect(String(name)).not.toMatch(/token/i);
      expect(String(value)).not.toContain(TOKEN);
    }
    for (const store of [localStorage, sessionStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        expect(store.getItem(store.key(i))).not.toContain(TOKEN);
      }
    }
  });
});
