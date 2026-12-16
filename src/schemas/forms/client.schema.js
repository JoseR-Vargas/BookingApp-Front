// ===== BOOKING CLIENT FORM =====
// The client step of the booking flow. The inputs keep their native attributes (they drive the
// :invalid styling); this schema decides whether the step may continue and mirrors those rules:
// name, email and phone are required (an empty value, not a blank one), the email must be a valid
// address by the HTML standard, and the optional id and notes may be empty.
// The caps match the backend (spec 42): past them it answers 400, so the inputs carry the same
// `maxLength` and a customer can never get there by typing.

import { z } from 'zod';
import { sanitizeInput } from '../../utils/sanitize.js';

export const CLIENT_FORM_MESSAGE = 'Por favor completa todos los campos requeridos';

export const CLIENT_LIMITS = Object.freeze({ name: 80, email: 254, phone: 30, notes: 500 });

// The booking payload is HTML-escaped before it is sent (bookingService.buildBookingPayload), so
// `&`, `<`, `>`, `"` and `'` arrive longer than typed. The backend caps what arrives: each cap is
// checked on the escaped text, or a note that fits as typed could still get a 400.
const fitsEscaped = (limit) => (value) => sanitizeInput(value).length <= limit;

// The email rule of the backend (BookingApp_Back src/shared/infrastructure/http/input-schemas.ts).
const BACKEND_EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export const clientSchema = z.object({
  name: z.string().min(1, CLIENT_FORM_MESSAGE)
    .refine(fitsEscaped(CLIENT_LIMITS.name), `El nombre puede tener hasta ${CLIENT_LIMITS.name} caracteres.`),
  id: z.string(),
  // Browsers strip surrounding whitespace from an email input before validating it.
  email: z.string().trim().min(1, CLIENT_FORM_MESSAGE)
    .refine(fitsEscaped(CLIENT_LIMITS.email), `El email puede tener hasta ${CLIENT_LIMITS.email} caracteres.`)
    .regex(z.regexes.html5Email, CLIENT_FORM_MESSAGE)
    // The backend also requires a dot in the domain (spec 42); `juan@gmail` must stop here.
    .regex(BACKEND_EMAIL, CLIENT_FORM_MESSAGE),
  phone: z.string().min(1, CLIENT_FORM_MESSAGE)
    .refine(fitsEscaped(CLIENT_LIMITS.phone), `El teléfono puede tener hasta ${CLIENT_LIMITS.phone} caracteres.`),
  notes: z.string()
    .refine(fitsEscaped(CLIENT_LIMITS.notes), `Las notas pueden tener hasta ${CLIENT_LIMITS.notes} caracteres.`),
});
