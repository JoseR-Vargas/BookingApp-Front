import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { APP_CONFIG } from '../config/appConfig.js';
import { authService } from './authService.js';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';

const EMAIL = 'ana@sur.com';
const PASSWORD = 'correct-horse-1';
const owner = { id: '1', email: EMAIL, name: 'Ana', role: 'owner', active: true };
const TOO_MANY = 'Demasiados intentos. Probá de nuevo en unos minutos.';

let httpMock;

const unauthorized = () => ({
  ok: false,
  status: 401,
  text: async () => JSON.stringify({ statusCode: 401, message: 'Invalid credentials', error: 'Unauthorized' }),
});

// Fake backend: POST /api/admin/session opens a session only for the right email + password.
function installBackend() {
  httpMock = installMockHttp(vi.fn(async (url, init) => {
    if (init.method === 'POST' && url.endsWith('/api/admin/session')) {
      const body = JSON.parse(init.body);
      if (body.email === EMAIL && body.password === PASSWORD) {
        return { ok: true, status: 200, json: async () => ({ ok: true, user: owner }) };
      }
      return unauthorized();
    }
    if (init.method === 'DELETE') return { ok: true, status: 200, json: async () => ({ ok: true }) };
    return unauthorized();
  }));
}

const storedValues = () => {
  const values = [];
  for (const store of [sessionStorage, localStorage]) {
    for (let i = 0; i < store.length; i += 1) {
      const name = store.key(i);
      values.push([name, store.getItem(name)]);
    }
  }
  return values;
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  installBackend();
});

afterEach(() => {
  vi.unstubAllGlobals();
  restoreHttp();
});

describe('authService login (email + password only)', () => {
  it('opens a cookie session with POST /api/admin/session sending email and password, and no Authorization', async () => {
    await expect(authService.login(EMAIL, PASSWORD)).resolves.toEqual({ username: 'Ana' });

    expect(httpMock).toHaveBeenCalledTimes(1);
    const [url, init] = httpMock.mock.calls[0];
    expect(url).toBe(`${APP_CONFIG.BACKEND_URL}/api/admin/session`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ email: EMAIL, password: PASSWORD });
    expect(init.headers).not.toHaveProperty('Authorization');
    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.getRole()).toBe('owner');
    expect(authService.getUser()).toBe('Ana');
  });

  it('never writes a key or the password to sessionStorage or localStorage after a successful login', async () => {
    await authService.login(EMAIL, PASSWORD);

    const values = storedValues();
    expect(values.length).toBeGreaterThan(0);
    for (const [name, value] of values) {
      expect(name).not.toMatch(/key|password/i);
      expect(value).not.toContain(PASSWORD);
    }
    expect(localStorage.length).toBe(0);
  });

  it('rejects an identifier that is not an email without calling the network', async () => {
    await expect(authService.login('admin', PASSWORD)).rejects.toThrow('Ingresá tu email.');

    expect(httpMock).not.toHaveBeenCalled();
    expect(authService.isAuthenticated()).toBe(false);
  });

  it('rejects empty fields without calling the backend', async () => {
    await expect(authService.login('', 'x')).rejects.toThrow('Por favor completa todos los campos');
    await expect(authService.login(EMAIL, '')).rejects.toThrow('Por favor completa todos los campos');
    expect(httpMock).not.toHaveBeenCalled();
  });

  it('a wrong password is a generic error without remaining attempts', async () => {
    const error = await authService.login(EMAIL, 'nope').catch((e) => e);

    expect(error.message).toBe('Usuario o contraseña incorrectos.');
    expect(authService.isAuthenticated()).toBe(false);
    expect(sessionStorage.length).toBe(0);
  });

  it('keeps no client lockout: the sixth wrong attempt still reaches the backend', async () => {
    for (let i = 0; i < 6; i += 1) {
      await expect(authService.login(EMAIL, 'nope')).rejects.toThrow('Usuario o contraseña incorrectos.');
    }
    expect(httpMock).toHaveBeenCalledTimes(6);

    await expect(authService.login(EMAIL, PASSWORD)).resolves.toEqual({ username: 'Ana' });
  });

  it('shows the backend message on a 429', async () => {
    httpMock.mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => JSON.stringify({ statusCode: 429, message: TOO_MANY }),
    });

    await expect(authService.login(EMAIL, PASSWORD)).rejects.toThrow(TOO_MANY);
    expect(authService.isAuthenticated()).toBe(false);
  });

  it('shows the backend 429 message as given, whatever its wording', async () => {
    httpMock.mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => JSON.stringify({ statusCode: 429, message: 'Esperá un rato.' }),
    });

    await expect(authService.login(EMAIL, PASSWORD)).rejects.toThrow('Esperá un rato.');
  });

  it('falls back to its own message on a 429 without a body', async () => {
    httpMock.mockResolvedValue({ ok: false, status: 429, text: async () => '' });

    const error = await authService.login(EMAIL, PASSWORD).catch((e) => e);
    expect(error.message).toBe(TOO_MANY);
  });

  it('reports a network failure with a distinct message', async () => {
    httpMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(authService.login(EMAIL, PASSWORD)).rejects.toThrow(
      'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.',
    );
    expect(authService.isAuthenticated()).toBe(false);
  });

  it('reports a server error (5xx) like a connectivity problem, not as wrong credentials', async () => {
    httpMock.mockResolvedValue({ ok: false, status: 500, text: async () => '' });

    await expect(authService.login(EMAIL, PASSWORD)).rejects.toThrow('No se pudo conectar con el servidor');
  });

  it('a 200 answer without a user is not a login', async () => {
    httpMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) });

    await expect(authService.login(EMAIL, PASSWORD)).rejects.toThrow(
      'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.',
    );
    expect(authService.isAuthenticated()).toBe(false);
  });
});

describe('authService logout', () => {
  it('closes the cookie session in the backend and clears the local state', async () => {
    await authService.login(EMAIL, PASSWORD);
    httpMock.mockClear();

    authService.logout();

    expect(httpMock).toHaveBeenCalledWith(`${APP_CONFIG.BACKEND_URL}/api/admin/session`, expect.objectContaining({ method: 'DELETE' }));
    expect(authService.isAuthenticated()).toBe(false);
    expect(authService.getUser()).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });
});

describe('startAccountSession (after the signup)', () => {
  it('stores the account of the business and no key', () => {
    authService.startAccountSession('sur', { email: EMAIL, name: 'Ana', role: 'owner' });

    expect(sessionStorage.getItem('isAdmin:sur')).toBe('true');
    expect(sessionStorage.getItem('adminUser:sur')).toBe('Ana');
    expect(sessionStorage.getItem('adminRole:sur')).toBe('owner');
    for (const [name] of storedValues()) expect(name).not.toMatch(/key|password/i);
  });
});
