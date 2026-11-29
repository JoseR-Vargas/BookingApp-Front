import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import { ownerService } from './ownerService.js';

let calls;
let reply;

beforeEach(() => {
  calls = [];
  installMockHttp(vi.fn(async (url, init) => {
    calls.push([init.method, url.replace(/^https?:\/\/[^/]+/, ''), init.body && JSON.parse(init.body)]);
    return reply;
  }));
});
afterEach(() => restoreHttp());

describe('ownerService (spec 27)', () => {
  it('logs in with the email and the password and answers the owner', async () => {
    reply = { ok: true, status: 200, json: async () => ({ ok: true, owner: { id: 'o1', email: 'a@b.co' } }) };
    await expect(ownerService.login('a@b.co', 'secret-secret')).resolves.toEqual({ id: 'o1', email: 'a@b.co' });
    expect(calls).toEqual([['POST', '/api/owner/session', { email: 'a@b.co', password: 'secret-secret' }]]);
  });

  it('refuses an empty form without calling the backend', async () => {
    await expect(ownerService.login('', '')).rejects.toThrow('Por favor completa todos los campos');
    expect(calls).toHaveLength(0);
  });

  it('rejects with the 401 of the backend when the credentials are wrong', async () => {
    reply = { ok: false, status: 401, json: async () => ({ message: 'Correo o contraseña incorrectos' }) };
    await expect(ownerService.login('a@b.co', 'bad-password-1')).rejects.toMatchObject({ status: 401 });
  });

  it('answers the owner of the live session and null when there is none', async () => {
    reply = { ok: true, status: 200, json: async () => ({ ok: true, owner: { id: 'o1', email: 'a@b.co' } }) };
    await expect(ownerService.current()).resolves.toEqual({ id: 'o1', email: 'a@b.co' });
    reply = { ok: false, status: 401, json: async () => ({ message: 'x' }) };
    await expect(ownerService.current()).resolves.toBeNull();
  });

  it('logs out with a DELETE', async () => {
    reply = { ok: true, status: 200, json: async () => ({ ok: true }) };
    await ownerService.logout();
    expect(calls).toEqual([['DELETE', '/api/owner/session', undefined]]);
  });
});
