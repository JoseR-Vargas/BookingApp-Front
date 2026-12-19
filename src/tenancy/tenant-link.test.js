import { describe, expect, it } from 'vitest';
import { bookingPath } from './tenant-link.js';

describe('bookingPath', () => {
  it('is the booking page of the business', () => {
    expect(bookingPath('sur')).toBe('/n/sur');
  });

  it('is /n/principal for the default business, never the product home', () => {
    expect(bookingPath(null)).toBe('/n/principal');
    expect(bookingPath('')).toBe('/n/principal');
  });
});
