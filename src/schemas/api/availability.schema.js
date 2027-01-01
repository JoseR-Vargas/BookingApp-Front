// ===== AVAILABILITY RESPONSES =====
// GET /api/availability (free start times per professional) and POST /api/bookings/availability.

import { z } from 'zod';

export const availabilitySchema = z.looseObject({
  date: z.string(),
  closed: z.boolean(),
  // SPEC 52: 'location' = services without professional, whose free starts come in `times`.
  mode: z.enum(['professional', 'location']).optional(),
  times: z.array(z.looseObject({ time: z.string() })).optional(),
  professionals: z.array(z.looseObject({
    id: z.string(),
    name: z.string(),
    slots: z.array(z.string()),
  })),
});

export const availabilityCheckSchema = z.looseObject({
  available: z.boolean(),
});
