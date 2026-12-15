import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../ui/toast.js', () => ({
  toast: { show: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import { authService } from '../services/authService.js';
import { toast } from '../ui/toast.js';
import Login from './Login.jsx';
import { TenantProvider } from '../tenancy/tenant-context.jsx';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';

// The fake backend opens a session only for this email + password.
const EMAIL = 'ana@sur.com';
const PASSWORD = 'correct-horse-1';
const TOO_MANY = 'Demasiados intentos. Probá de nuevo en unos minutos.';

let httpMock;

function installBackend() {
  httpMock = installMockHttp(async (_url, init) => {
    const body = init.body ? JSON.parse(init.body) : {};
    return body.email === EMAIL && body.password === PASSWORD
      ? { ok: true, status: 200, json: async () => ({ ok: true, user: { id: '1', email: EMAIL, name: 'Ana', role: 'owner', active: true } }) }
      : { ok: false, status: 401, text: async () => JSON.stringify({ message: 'Invalid credentials' }) };
  });
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<p>admin page</p>} />
        <Route path="/" element={<p>home page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

// Fake timers drive the redirect delay; user-event needs the timer advance hook, otherwise its
// internal delays would hang.
function setup() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  renderLogin();
  return user;
}

async function submit(user, username, password) {
  const userInput = screen.getByLabelText('Email');
  const passInput = screen.getByLabelText('Contraseña');
  await user.clear(userInput);
  await user.clear(passInput);
  if (username) await user.type(userInput, username);
  if (password) await user.type(passInput, password);
  await user.click(screen.getByRole('button', { name: /Iniciar Sesión/ }));
}

beforeEach(() => {
  vi.useFakeTimers();
  // Testing Library only advances fake timers inside its async helpers when it detects a `jest`
  // global; without this shim every waitFor/findBy hangs under vitest fake timers.
  globalThis.jest = { advanceTimersByTime: (ms) => vi.advanceTimersByTime(ms) };
  sessionStorage.clear();
  installBackend();
  Object.values(toast).forEach((fn) => fn.mockClear());
});

afterEach(() => {
  vi.unstubAllGlobals();
  restoreHttp();
  delete globalThis.jest;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Login page markup', () => {
  it('renders the branding, both fields, the submit button and the way back home', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'BookingApp' })).toBeInTheDocument();
    expect(screen.getByText('Panel de Administración')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Email')).toHaveAttribute('placeholder', 'Ingresa tu email');
    expect(screen.queryByLabelText('Usuario')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByRole('button', { name: /Iniciar Sesión/ })).toBeEnabled();
    expect(screen.getByRole('link', { name: /Volver al inicio/ })).toHaveAttribute('href', '/');
  });

  it('keeps the legacy behaviour of NOT redirecting an already authenticated visitor', () => {
    sessionStorage.setItem('isAdmin', 'true');

    setup();

    expect(screen.getByRole('heading', { name: 'BookingApp' })).toBeInTheDocument();
    expect(screen.queryByText('admin page')).not.toBeInTheDocument();
  });
});

describe('Login forgot-password link (spec 42)', () => {
  it('links the default business to /recuperar', () => {
    setup();

    expect(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toHaveAttribute('href', '/recuperar');
  });

  it('links a business to its own recover page', () => {
    render(
      <MemoryRouter initialEntries={['/n/sur/login']}>
        <TenantProvider slug="sur"><Login /></TenantProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toHaveAttribute('href', '/n/sur/recuperar');
    // The way back keeps pointing at the home of that business.
    expect(screen.getByRole('link', { name: /Volver al inicio/ })).toHaveAttribute('href', '/n/sur');
  });
});

describe('Login success flow', () => {
  it('toasts success, stores the session and navigates to /admin after exactly 1000ms', async () => {
    const user = setup();

    await submit(user, EMAIL, PASSWORD);

    expect(toast.success).toHaveBeenCalledWith('Inicio de sesión exitoso');
    expect(sessionStorage.getItem('isAdmin')).toBe('true');
    expect(screen.queryByText('admin page')).not.toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(999); });
    expect(screen.queryByText('admin page')).not.toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByText('admin page')).toBeInTheDocument();
  });

  it('trims the username before authenticating', async () => {
    const login = vi.spyOn(authService, 'login');
    const user = setup();

    await submit(user, `  ${EMAIL}  `, PASSWORD);

    expect(login).toHaveBeenCalledWith(EMAIL, PASSWORD);
    expect(toast.success).toHaveBeenCalledWith('Inicio de sesión exitoso');
  });

  it('shows the spinner label and disables the button while the request is pending', async () => {
    let resolveLogin;
    vi.spyOn(authService, 'login').mockImplementation(
      () => new Promise((resolve) => { resolveLogin = resolve; }),
    );
    const user = setup();

    await submit(user, EMAIL, PASSWORD);

    const button = screen.getByRole('button', { name: /Iniciando sesión\.\.\./ });
    expect(button).toBeDisabled();
    expect(screen.queryByRole('button', { name: /^Iniciar Sesión/ })).not.toBeInTheDocument();

    await act(async () => { resolveLogin({ username: 'Ana' }); });

    // Legacy never re-enabled the button after a successful login: the redirect follows.
    expect(screen.getByRole('button', { name: /Iniciando sesión\.\.\./ })).toBeDisabled();
  });

  it('does not navigate if the page unmounts before the redirect fires', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = renderLogin();

    await submit(user, EMAIL, PASSWORD);
    unmount();

    expect(() => act(() => { vi.advanceTimersByTime(1000); })).not.toThrow();
  });
});

describe('Login failure flow', () => {
  it('toasts the generic error, without remaining attempts, and restores the button', async () => {
    const user = setup();

    await submit(user, EMAIL, 'wrong');

    expect(toast.error).toHaveBeenCalledWith('Usuario o contraseña incorrectos.');
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Iniciar Sesión/ })).toBeEnabled();
    expect(sessionStorage.getItem('isAdmin')).toBeNull();
    expect(screen.queryByText('admin page')).not.toBeInTheDocument();
  });

  it('keeps no client lockout: after five failures valid credentials still log in', async () => {
    const user = setup();

    for (let i = 0; i < 5; i += 1) await submit(user, EMAIL, 'nope');
    expect(toast.error).toHaveBeenLastCalledWith('Usuario o contraseña incorrectos.');

    await submit(user, EMAIL, PASSWORD);
    expect(toast.success).toHaveBeenCalledWith('Inicio de sesión exitoso');
  }, 20000); // six typed submissions: slow when the whole suite runs in parallel

  it('shows the backend message when it answers 429', async () => {
    httpMock.mockResolvedValue({ ok: false, status: 429, text: async () => JSON.stringify({ statusCode: 429, message: TOO_MANY }) });
    const user = setup();

    await submit(user, EMAIL, PASSWORD);

    expect(toast.error).toHaveBeenCalledWith(TOO_MANY);
    expect(sessionStorage.getItem('isAdmin')).toBeNull();
    expect(screen.getByRole('button', { name: /Iniciar Sesión/ })).toBeEnabled();
  });

  it('does not call the backend with an identifier that is not an email', async () => {
    const user = setup();

    await submit(user, 'admin', PASSWORD);

    expect(httpMock).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('isAdmin')).toBeNull();
  });

  it('keeps no key nor password in sessionStorage or localStorage after a successful login', async () => {
    localStorage.clear();
    const user = setup();

    await submit(user, EMAIL, PASSWORD);

    expect(toast.success).toHaveBeenCalledWith('Inicio de sesión exitoso');
    for (const store of [sessionStorage, localStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        const name = store.key(i);
        expect(name).not.toMatch(/key|password/i);
        expect(store.getItem(name)).not.toContain(PASSWORD);
      }
    }
  });

  it('shows a distinct message when the backend cannot be reached and keeps the form usable', async () => {
    httpMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const user = setup();

    await submit(user, EMAIL, PASSWORD);

    expect(toast.error).toHaveBeenCalledWith(
      'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.',
    );
    expect(screen.getByRole('button', { name: /Iniciar Sesión/ })).toBeEnabled();
  });
});
