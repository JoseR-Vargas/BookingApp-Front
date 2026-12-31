// ===== RECUPERAR LA CONTRASEÑA (spec 42) =====
// A business account asks for a link by email and then sets a new password with the token of that
// link. Both calls name the business through the X-Tenant header that the HTTP client adds from the
// route (`/n/<slug>/...`). The token only travels in the request body: nothing here stores it.

import { apiClient } from '../core/apiClient.js';

export const FORGOT_SENT_MESSAGE = 'Si el email tiene una cuenta, te enviamos un enlace para cambiar la contraseña.';
export const RESET_DONE_MESSAGE = 'Listo. Ya podés entrar con tu contraseña nueva.';
export const BAD_LINK_MESSAGE = 'El enlace no es válido o ya venció. Pedí uno nuevo.';
const TOO_MANY_ATTEMPTS_MESSAGE = 'Demasiados intentos. Probá de nuevo en unos minutos.';
const UNREACHABLE_MESSAGE = 'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.';
// What the HTTP client says when an error body carries no message of its own.
const GENERIC_TOO_MANY_REQUESTS = 'Demasiadas peticiones. Intenta más tarde.';
const GENERIC_HTTP_ERROR = /^HTTP error! status: /;

const ownMessage = (error) => (
  error.message && error.message !== GENERIC_TOO_MANY_REQUESTS && !GENERIC_HTTP_ERROR.test(error.message)
    ? error.message
    : null
);

/** The message the page shows for a failed call: the backend one when it sent one. */
export function failure(error, fallback400) {
  const status = error && error.status;
  if (status === 429) return new Error(ownMessage(error) || TOO_MANY_ATTEMPTS_MESSAGE);
  if (status >= 400 && status < 500) return new Error(ownMessage(error) || fallback400);
  return new Error(UNREACHABLE_MESSAGE);
}

export const messageOf = (answer, fallback) => (answer && typeof answer.message === 'string' && answer.message) || fallback;

/** POST /api/admin/password/forgot: always 202 with the same message, exists the account or not. */
export async function requestPasswordReset(email) {
  try {
    return messageOf(await apiClient.post('/api/admin/password/forgot', { email }), FORGOT_SENT_MESSAGE);
  } catch (error) {
    throw failure(error, UNREACHABLE_MESSAGE);
  }
}

/** POST /api/admin/password/reset: sets the new password; it does not open a session. */
export async function resetPassword(token, password) {
  try {
    return messageOf(await apiClient.post('/api/admin/password/reset', { token, password }), RESET_DONE_MESSAGE);
  } catch (error) {
    throw failure(error, BAD_LINK_MESSAGE);
  }
}
