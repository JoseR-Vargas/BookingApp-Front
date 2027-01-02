import { describe, expect, it } from 'vitest';
import { describeResponseSchema } from '../../test/schemaCases.js';
import { brandingSchema } from './branding.schema.js';

const BRANDING = {
  businessName: 'Barbería Don Pepe',
  colors: { accent: '#c9a96e', background: '#0d0d0d', text: '#f5f0e8', button: null },
  logoUrl: '/api/branding/logo?v=1763300000000',
};

describeResponseSchema('brandingSchema (GET /api/branding)', brandingSchema, BRANDING, [
  'businessName',
  'colors',
  'colors.accent',
  'colors.background',
  'colors.text',
  'colors.button',
  'logoUrl',
]);

describe('brandingSchema nullable fields', () => {
  it('accepts the unbranded answer (null name and logo, no custom button)', () => {
    const unbranded = { businessName: null, colors: { ...BRANDING.colors, button: '#295294' }, logoUrl: null };
    expect(brandingSchema.safeParse(unbranded).success).toBe(true);
  });
});

describe('brandingSchema country (spec 60)', () => {
  it('accepts it, and its absence on an older backend', () => {
    expect(brandingSchema.safeParse({ ...BRANDING, country: 'AR', currency: 'ARS' }).success).toBe(true);
    expect(brandingSchema.safeParse(BRANDING).success).toBe(true);
    expect(brandingSchema.safeParse({ ...BRANDING, country: 5 }).success).toBe(false);
  });
});

describe('brandingSchema hero photo (spec 61)', () => {
  const heroImage = { url: '/api/branding/hero-image?v=1', focus: { x: 20, y: 80 }, intensity: 'soft' };
  it('accepts it, null, and its absence on an older backend', () => {
    expect(brandingSchema.safeParse({ ...BRANDING, heroImage }).success).toBe(true);
    expect(brandingSchema.safeParse({ ...BRANDING, heroImage: null }).success).toBe(true);
    expect(brandingSchema.safeParse(BRANDING).success).toBe(true);
    expect(brandingSchema.safeParse({ ...BRANDING, heroImage: { ...heroImage, focus: { x: 'a', y: 0 } } }).success).toBe(false);
  });
});
