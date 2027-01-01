// ===== PUBLIC AVAILABILITY RESPONSE =====
// GET /api/public-availability (the /disponibilidad page): off, or the next days with their free times.

import { z } from 'zod';

const disabled = z.looseObject({ enabled: z.literal(false) });

const enabled = z.looseObject({
  enabled: z.literal(true),
  services: z.array(z.looseObject({
    id: z.string(),
    name: z.string(),
    duration: z.number(),
    pricing: z.enum(['fixed', 'hourly']).optional(),
  })),
  // null: no service is published yet.
  serviceId: z.string().nullable().optional(),
  mode: z.enum(['professional', 'location']).optional(),
  locationId: z.string().optional(),
  locations: z.array(z.looseObject({ id: z.string(), name: z.string() })).optional(),
  days: z.array(z.looseObject({
    date: z.string(),
    closed: z.boolean(),
    // The stretches the location is open (SPEC 54); '24:00' closes a day that reaches midnight.
    hours: z.array(z.looseObject({ open: z.string(), close: z.string() })).optional(),
    times: z.array(z.looseObject({
      time: z.string(),
      professionals: z.array(z.looseObject({ id: z.string(), name: z.string() })),
    })),
  })),
});

export const publicAvailabilitySchema = z.union([disabled, enabled]);
