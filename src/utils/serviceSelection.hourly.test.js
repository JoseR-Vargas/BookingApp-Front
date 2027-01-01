// SPEC 56: services by the hour. Same cases as the backend (service-duration.rules.spec.ts).
import { describe, expect, it } from 'vitest';
import { formatDuration } from './format.js';
import {
  canAddService, getChosenDuration, getTotalDuration, getTotalPrice, isHourlySelection, setChosenDuration,
} from './serviceSelection.js';

const van = { id: 'van', price: 10000, duration: 120, maxDuration: 480, pricing: 'hourly', professionals: ['ana'] };
const pack = { id: 'pack', price: 50000, duration: 340, professionals: ['ana'] };

describe('services by the hour', () => {
  it('starts at the minimum', () => {
    expect(getTotalDuration([van])).toBe(120);
    expect(getTotalPrice([van])).toBe(20000);
    expect(getChosenDuration([van])).toBe(120);
  });

  it.each([[10000, 150, 25000], [10000, 480, 80000], [999, 150, 2498]])(
    'at %i per hour, %i minutes cost %i',
    (price, minutes, total) => {
      const chosen = setChosenDuration([{ ...van, price }], minutes);
      expect(getTotalPrice(chosen)).toBe(total);
      expect(getTotalDuration(chosen)).toBe(minutes);
    },
  );

  it('never leaves the limits of the service', () => {
    expect(getChosenDuration(setChosenDuration([van], 90))).toBe(120);
    expect(getChosenDuration(setChosenDuration([van], 510))).toBe(480);
  });

  it('a fixed price has no chosen duration', () => {
    expect(getChosenDuration([pack])).toBeUndefined();
    expect(setChosenDuration([pack], 60)).toEqual([pack]);
    expect(isHourlySelection([])).toBe(false);
  });

  it('is never combined', () => {
    expect(canAddService([van], pack)).toBe(false);
    expect(canAddService([pack], van)).toBe(false);
    expect(canAddService([], van)).toBe(true);
  });

  it.each([[30, '30 min'], [120, '2 h'], [150, '2 h 30 min']])('writes %i minutes as %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});
