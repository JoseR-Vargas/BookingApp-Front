// ===== RECUPERAR LA CONTRASEÑA (spec 42) =====
// The recover page asks for an email; the reset page asks for the new password twice. The rules
// mirror the backend (MIN_PASSWORD_LENGTH 10, MAX_PASSWORD_LENGTH 128), so a mistake is caught here
// before the request is sent.

import { z } from 'zod';

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
export const EMAIL_MAX = 254;

const INVALID_EMAIL = 'Ingresá un email válido.';
export const PASSWORD_TOO_SHORT = `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
export const PASSWORDS_DIFFER = 'Las contraseñas no coinciden.';

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, INVALID_EMAIL).max(EMAIL_MAX, INVALID_EMAIL).regex(z.regexes.html5Email, INVALID_EMAIL),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(PASSWORD_MIN, PASSWORD_TOO_SHORT)
    .max(PASSWORD_MAX, `La contraseña puede tener hasta ${PASSWORD_MAX} caracteres.`),
  confirm: z.string(),
}).refine(({ password, confirm }) => password === confirm, { message: PASSWORDS_DIFFER, path: ['confirm'] });
