import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import { TenantProvider } from '../tenancy/tenant-context.jsx';
import ResetPassword from './ResetPassword.jsx';

const TOKEN = 'Zm9vYmFyYmF6cXV4LXRva2VuLTMyLWJ5dGVz';
const DONE = 'Listo. Ya podés entrar con tu contraseña nueva.';
const BAD_LINK = 'El enlace no es válido o ya venció. Pedí uno nuevo.';
const TOO_SHORT = 'La contraseña debe tener al menos 10 caracteres.';
const MISMATCH = 'Las contraseñas no coinciden.';
const GOOD = 'una-clave-larga';

const renderPage = ({ slug = null, query = `?token=${TOKEN}` } = {}) => {
  const base = slug ? `/n/${slug}` : '';
  return render(
    <MemoryRouter initialEntries={[`${base}/restablecer${query}`]}>
      <TenantProvider slug={slug}>
        <Routes>
          <Route path={`${base}/restablecer`} element={<ResetPassword />} />
          <Route path={`${base}/login`} element={<p>login page</p>} />
        </Routes>
      </TenantProvider>
    </MemoryRouter>,
  );
};

async function submit(user, password, confirm = password) {
  await user.type(screen.getByLabelText('Contraseña nueva'), password);
  await user.type(screen.getByLabelText('Repetí la contraseña'), confirm);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

const answer = (status, message) => (status < 300
  ? { ok: true, status, json: async () => ({ message }) }
  : { ok: false, status, text: async () => JSON.stringify({ statusCode: status, message }) });

function expectNoTokenStored() {
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i += 1) {
      const name = store.key(i);
      expect(name).not.toMatch(/token/i);
      expect(store.getItem(name)).not.toContain(TOKEN);
    }
  }
}

let setItem;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setItem = vi.spyOn(Storage.prototype, 'setItem');
});

afterEach(() => {
  restoreHttp();
  vi.restoreAllMocks();
});

describe('ResetPassword page (spec 42)', () => {
  it('asks for the new password twice', () => {
    installMockHttp(vi.fn());
    renderPage();

    expect(screen.getByRole('heading', { name: 'BookingApp' })).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña nueva')).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByLabelText('Repetí la contraseña')).toHaveAttribute('autocomplete', 'new-password');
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

  it('on 200 shows the message and a button to the login of the same business', async () => {
    const http = installMockHttp(vi.fn(async () => answer(200, DONE)));
    const user = userEvent.setup();
    renderPage({ slug: 'sur' });

    await submit(user, GOOD);

    expect(await screen.findByRole('status')).toHaveTextContent(DONE);
    expect(JSON.parse(http.mock.calls[0][1].body)).toEqual({ token: TOKEN, password: GOOD });
    expect(screen.queryByLabelText('Contraseña nueva')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ir a iniciar sesión' }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('on 200 of the default business goes back to /login', async () => {
    installMockHttp(vi.fn(async () => answer(200, DONE)));
    const user = userEvent.setup();
    renderPage();

    await submit(user, GOOD);
    await user.click(await screen.findByRole('button', { name: 'Ir a iniciar sesión' }));

    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it.each([BAD_LINK, TOO_SHORT])('on 400 shows %j and a link to ask for a new one', async (message) => {
    installMockHttp(vi.fn(async () => answer(400, message)));
    const user = userEvent.setup();
    renderPage({ slug: 'sur' });

    await submit(user, GOOD);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toHaveAttribute('href', '/n/sur/recuperar');
    expect(screen.queryByRole('button', { name: 'Ir a iniciar sesión' })).not.toBeInTheDocument();
  });

  it('without a token says the link is not valid, links to /recuperar and sends nothing', async () => {
    const http = installMockHttp(vi.fn());
    renderPage({ query: '' });

    expect(screen.getByRole('alert')).toHaveTextContent(BAD_LINK);
    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toHaveAttribute('href', '/recuperar');
    expect(screen.queryByLabelText('Contraseña nueva')).not.toBeInTheDocument();
    expect(http).not.toHaveBeenCalled();
  });

  it('never writes the token to localStorage or sessionStorage', async () => {
    installMockHttp(vi.fn(async () => answer(200, DONE)));
    const user = userEvent.setup();
    renderPage({ slug: 'sur' });

    await submit(user, GOOD);
    await screen.findByRole('status');

    for (const [name, value] of setItem.mock.calls) {
      expect(String(name)).not.toMatch(/token/i);
      expect(String(value)).not.toContain(TOKEN);
    }
    expectNoTokenStored();
  });
});
