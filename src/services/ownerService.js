// ===== OWNER SERVICE =====
// The account of the owner of the platform (spec 27): email and password open a cookie session
// (`owner_session`, HttpOnly). The browser never holds a secret: it only asks the backend whether
// the cookie is still good.

import { apiClient } from '../core/apiClient.js';

export const ownerService = {
  /** Opens the session. Rejects with the backend message (401 / 429). */
  async login(email, password) {
    if (!email || !password) throw new Error('Por favor completa todos los campos');
    const answer = await apiClient.post('/api/owner/session', { email, password });
    return answer.owner;
  },

  /** The owner of the live session, or null when there is none. */
  async current() {
    try {
      const answer = await apiClient.get('/api/owner/session');
      return answer.owner;
    } catch (error) {
      if (error && error.status === 401) return null;
      throw error;
    }
  },

  async logout() {
    await apiClient.delete('/api/owner/session');
  },
};
