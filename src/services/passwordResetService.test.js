import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import { APP_CONFIG } from '../config/appConfig.js';
import { requestPasswordReset, resetPassword } from './passwordResetService.js';

const SENT = 'Si el email tiene una cuenta, te enviamos un enlace para cambiar la contraseña.';
const TOO_MANY = 'Demasiados intentos. Probá de nuevo en unos minutos.';
const DONE = 'Listo. Ya podés entrar con tu contraseña nueva.';
const BAD_LINK = 'El enlace no es válido o ya venció. Pedí uno nuevo.';
const UNREACHABLE = 'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.';

const answer = (status, body) => (status < 300
  ? { ok: true, status, json: async () => body }
  : { ok: false, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });

afterEach(() => {
  restoreHttp();
  window.history.pushState({}, '', '/');
});

describe('requestPasswordReset (POST /api/admin/password/forgot)', () => {
  it('sends the email of the business named by the route and returns the 202 message', async () => {
    window.history.pushState({}, '', '/n/sur/recuperar');
    const http = installMockHttp(vi.fn(async () => answer(202, { message: SENT })));

    await expect(requestPasswordReset('ana@sur.com')).resolves.toBe(SENT);

    const [url, init] = http.mock.calls[0];
    expect(url.replace(APP_CONFIG.BACKEND_URL, '')).toBe('/api/admin/password/forgot');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ email: 'ana@sur.com' });
    expect(init.headers['X-Tenant']).toBe('sur');
  });

  it('sends no X-Tenant from the default business', async () => {
    const http = installMockHttp(vi.fn(async () => answer(202, { message: SENT })));
    await requestPasswordReset('ana@sur.com');
    expect(http.mock.calls[0][1].headers['X-Tenant']).toBeUndefined();
  });

  it('falls back to the 202 message when the body carries none', async () => {
    installMockHttp(vi.fn(async () => answer(202, {})));
    await expect(requestPasswordReset('ana@sur.com')).resolves.toBe(SENT);
  });

  it('rejects with the backend message on 429', async () => {
    installMockHttp(vi.fn(async () => answer(429, { statusCode: 429, message: TOO_MANY })));
    await expect(requestPasswordReset('ana@sur.com')).rejects.toThrow(TOO_MANY);
  });

  it('rejects with the too-many message on a 429 without its own message', async () => {
    installMockHttp(vi.fn(async () => answer(429)));
    await expect(requestPasswordReset('ana@sur.com')).rejects.toThrow(TOO_MANY);
  });

  it('rejects with the unreachable message when the network fails', async () => {
    installMockHttp(vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(requestPasswordReset('ana@sur.com')).rejects.toThrow(UNREACHABLE);
  });
});

describe('resetPassword (POST /api/admin/password/reset)', () => {
  it('sends the token and the password and returns the 200 message', async () => {
    window.history.pushState({}, '', '/n/sur/restablecer');
    const http = installMockHttp(vi.fn(async () => answer(200, { message: DONE })));

    await expect(resetPassword('tok-123', 'una-clave-larga')).resolves.toBe(DONE);

    const [url, init] = http.mock.calls[0];
    expect(url.replace(APP_CONFIG.BACKEND_URL, '')).toBe('/api/admin/password/reset');
    expect(JSON.parse(init.body)).toEqual({ token: 'tok-123', password: 'una-clave-larga' });
    expect(init.headers['X-Tenant']).toBe('sur');
  });

  it.each([BAD_LINK, 'La contraseña debe tener al menos 10 caracteres.', 'Datos inválidos.'])(
    'rejects with the 400 message %j',
    async (message) => {
      installMockHttp(vi.fn(async () => answer(400, { statusCode: 400, message })));
      await expect(resetPassword('tok', 'una-clave-larga')).rejects.toThrow(message);
    },
  );

  it('rejects with the bad-link message on a 400 without a message', async () => {
    installMockHttp(vi.fn(async () => answer(400)));
    await expect(resetPassword('tok', 'una-clave-larga')).rejects.toThrow(BAD_LINK);
  });

  it('rejects with the unreachable message on a server error or a network failure', async () => {
    installMockHttp(vi.fn(async () => answer(500)));
    await expect(resetPassword('tok', 'una-clave-larga')).rejects.toThrow(UNREACHABLE);
    installMockHttp(vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(resetPassword('tok', 'una-clave-larga')).rejects.toThrow(UNREACHABLE);
  });
});
