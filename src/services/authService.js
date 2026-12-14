// ===== SERVICIO DE AUTENTICACIÓN =====
// Admins log in with email + password: POST /api/admin/session opens an HttpOnly cookie session
// (spec 20). The browser never holds a credential: sessionStorage only keeps who is logged in and
// their role, for the UI. Brute-force limits live in the backend, which answers 429 (spec 41).

import { apiClient } from '../core/apiClient.js';
import { currentTenantSlug } from '../tenancy/tenant-resolver.js';
import { sessionKey } from '../tenancy/tenant-storage.js';

const KEYS = ['isAdmin', 'adminUser', 'adminRole', 'adminMode'];

const WRONG_CREDENTIALS_MESSAGE = 'Usuario o contraseña incorrectos.';
const TOO_MANY_ATTEMPTS_MESSAGE = 'Demasiados intentos. Probá de nuevo en unos minutos.';
const UNREACHABLE_MESSAGE = 'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.';
// What the HTTP client says on a 429 whose body carries no message of its own.
const GENERIC_TOO_MANY_REQUESTS = 'Demasiadas peticiones. Intenta más tarde.';

// The admin session is per business (spec 19): the default one keeps the legacy keys.
const key = (name) => sessionKey(name, currentTenantSlug());

function storeSession(scoped, user) {
  sessionStorage.setItem(scoped('isAdmin'), 'true');
  sessionStorage.setItem(scoped('adminUser'), user.name || user.email);
  sessionStorage.setItem(scoped('adminRole'), user.role);
  sessionStorage.setItem(scoped('adminMode'), 'session');
}

function loginError(error) {
  const status = error && error.status;
  if (status === 401) return new Error(WRONG_CREDENTIALS_MESSAGE);
  if (status === 429) {
    const message = error.message && error.message !== GENERIC_TOO_MANY_REQUESTS ? error.message : TOO_MANY_ATTEMPTS_MESSAGE;
    return new Error(message);
  }
  return new Error(UNREACHABLE_MESSAGE);
}

export const authService = {
  async login(email, password) {
    if (!email || !password) {
      throw new Error('Por favor completa todos los campos');
    }
    if (!email.includes('@')) {
      throw new Error('Ingresá tu email.');
    }

    let opened;
    try {
      opened = await apiClient.post('/api/admin/session', { email, password });
    } catch (error) {
      throw loginError(error);
    }

    const user = opened && opened.user;
    if (!user || !user.role) {
      throw new Error(UNREACHABLE_MESSAGE);
    }
    storeSession(key, user);
    return { username: user.name || user.email };
  },

  logout() {
    // The cookie is HttpOnly: only the backend can clear it. Best effort, the local state goes either way.
    if (sessionStorage.getItem(key('adminMode')) === 'session') {
      apiClient.delete('/api/admin/session').catch(() => {});
    }
    KEYS.forEach((name) => sessionStorage.removeItem(key(name)));
  },

  isAuthenticated() {
    return sessionStorage.getItem(key('isAdmin')) === 'true';
  },

  getUser() {
    return sessionStorage.getItem(key('adminUser'));
  },

  /** Opens the local state of an account session of a business (after the signup). */
  startAccountSession(slug, user) {
    storeSession((name) => sessionKey(name, slug || null), user);
  },

  /** `owner`, `staff` or `viewer`, as the backend returned it on login. */
  getRole() {
    return sessionStorage.getItem(key('adminRole')) || 'owner';
  },
};
