// ===== BRANDING RESPONSE =====
// GET /api/branding: business name, colors and the logo URL (relative to the backend).

import { z } from 'zod';

const text = z.string().optional();

/** Only the texts of the home the admin wrote (SPEC 53). */
export const homeTextsSchema = z.looseObject({
  heroEyebrow: text,
  heroTitle: text,
  heroSubtitle: text,
  reserveButton: text,
  servicesTitle: text,
  servicesSubtitle: text,
  cards: z.array(z.looseObject({ title: text, text })).optional(),
  servicesButton: text,
  footerTagline: text,
});

export const brandingSchema = z.looseObject({
  businessName: z.string().nullable(),
  colors: z.looseObject({
    accent: z.string(),
    background: z.string(),
    text: z.string(),
    // null: the buttons follow the accent.
    button: z.string().nullable(),
  }),
  logoUrl: z.string().nullable(),
  // Missing on a backend older than SPEC 53.
  homeTexts: homeTextsSchema.optional(),
  // Missing on a backend older than SPEC 61; null without a photo.
  heroImage: z
    .looseObject({
      url: z.string(),
      focus: z.looseObject({ x: z.number(), y: z.number() }),
      intensity: z.string(),
    })
    .nullish(),
  // Missing on a backend older than SPEC 60.
  country: text,
  currency: text,
});
