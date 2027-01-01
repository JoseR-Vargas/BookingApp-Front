// ===== CATALOG RESPONSES =====
// GET /api/catalog (public) and GET /api/admin/catalog. Only what the UI reads is required; objects
// are loose so a field the backend adds later is accepted and kept.

import { z } from 'zod';

const closedDay = z.looseObject({ closed: z.literal(true) });
// The day's own start times (SPEC 06); absent = the general interval applies.
const starts = z.array(z.string()).optional();
const openDay = z.looseObject({ closed: z.literal(false), open: z.string(), close: z.string(), starts });
// The 30-minute blocks attended that day (SPEC 54).
const blocksDay = z.looseObject({ closed: z.literal(false), blocks: z.array(z.string()), starts });

// Keys follow Date.getDay(): '0' = Sunday.
export const scheduleSchema = z.looseObject({
  weekly: z.record(z.string(), z.union([closedDay, openDay, blocksDay])),
  slotIntervalMinutes: z.number(),
  startIntervalMinutes: z.number().optional(),
});

const professionalFields = {
  id: z.string(),
  name: z.string(),
  specialty: z.string(),
  experience: z.string(),
  rating: z.number(),
  avatar: z.string(),
  photoUrl: z.string().nullable().optional(),
  locations: z.array(z.string()).optional(),
};

const serviceFields = {
  id: z.string(),
  name: z.string(),
  description: z.string(),
  price: z.number(),
  duration: z.number(),
  // SPEC 56: by the hour, `price` is the price of one hour and `duration` the minimum. Absent = fixed.
  pricing: z.enum(['fixed', 'hourly']).optional(),
  maxDuration: z.number().nullable().optional(),
  professionals: z.array(z.string()),
  icon: z.string(),
};

const locationFields = {
  id: z.string(),
  name: z.string(),
  address: z.string(),
  schedule: scheduleSchema,
};

export const catalogSchema = z.looseObject({
  professionals: z.array(z.looseObject(professionalFields)),
  // `mode: 'location'`: the service is booked without professional (SPEC 52).
  services: z.array(z.looseObject({ ...serviceFields, mode: z.enum(['professional', 'location']).optional() })),
  schedule: scheduleSchema,
  locations: z.array(z.looseObject(locationFields)).optional(),
});

export const adminCatalogSchema = z.looseObject({
  professionals: z.array(z.looseObject({ ...professionalFields, active: z.boolean() })),
  services: z.array(z.looseObject({ ...serviceFields, active: z.boolean() })),
  schedule: scheduleSchema,
  locations: z.array(z.looseObject({ ...locationFields, active: z.boolean() })).optional(),
  publicAvailability: z.looseObject({
    enabled: z.boolean(),
    days: z.number(),
    serviceIds: z.array(z.string()).nullable(),
  }).optional(),
});
