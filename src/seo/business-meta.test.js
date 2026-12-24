import { describe, expect, it } from 'vitest';
import { businessMeta } from './business-meta.js';

describe('businessMeta (SPEC 45)', () => {
  it('lists fewer than three services when the catalog has fewer', () => {
    const meta = businessMeta({ name: 'Sur', slug: 'sur', services: [{ name: 'Corte' }, { name: 'Barba' }] });
    expect(meta.description).toBe('Reservá tu turno en Sur: Corte, Barba. Elegí día y hora en minutos.');
  });

  it('leaves the list out when the business has no services yet', () => {
    const meta = businessMeta({ name: 'Sur', slug: 'sur', services: [] });
    expect(meta.description).toBe('Reservá tu turno en Sur. Elegí día y hora en minutos.');
  });
});
