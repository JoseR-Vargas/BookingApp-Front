// ===== SERVICE FORM =====
// Required-ness only: the numeric limits (price >= 0, duration 5-480, lengths) belong to the backend,
// whose message is shown as is, so the two never disagree. price and duration are the raw input text.

import { z } from 'zod';

export const serviceSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio'),
  price: z.string().min(1, 'Ingresa el precio'),
  // SPEC 56: a fixed price has one duration; by the hour there is a minimum and a maximum, in hours.
  pricing: z.enum(['fixed', 'hourly']).default('fixed'),
  duration: z.string(),
  minHours: z.string().default(''),
  maxHours: z.string().default(''),
  // Empty: the client books the service directly, without professional (SPEC 52).
  professionals: z.array(z.string()),
}).superRefine((form, context) => {
  const required = (path, message) => context.addIssue({ code: 'custom', path: [path], message });
  if (form.pricing === 'fixed') {
    if (!form.duration) required('duration', 'Ingresa la duración');
    return;
  }
  if (!(Number(form.minHours) > 0)) required('minHours', 'Ingresa el mínimo de horas');
  if (!(Number(form.maxHours) > 0)) required('maxHours', 'Ingresa el máximo de horas');
});
