// ===== ACEPTAR LA INVITACIÓN (spec 51) =====
// The admin of a business created by the owner of the platform sets the password with the token of
// the invitation email. The call names the business through the X-Tenant header that the HTTP client
// adds from the route (`/n/<slug>/activar`). The token only travels in the request body.

import { apiClient } from '../core/apiClient.js';
import { failure } from './passwordResetService.js';

export const INVITATION_ACCEPTED_MESSAGE = 'Listo. Ya puedes entrar a tu negocio.';
export const BAD_INVITATION_MESSAGE = 'El enlace no es válido o ya venció. Pide uno nuevo al administrador de BookingApp.';

/** POST /api/admin/invitation/accept: sets the password and starts the trial; it opens no session. */
export async function acceptInvitation(token, password) {
  try {
    await apiClient.post('/api/admin/invitation/accept', { token, password });
    return INVITATION_ACCEPTED_MESSAGE;
  } catch (error) {
    throw failure(error, BAD_INVITATION_MESSAGE);
  }
}
