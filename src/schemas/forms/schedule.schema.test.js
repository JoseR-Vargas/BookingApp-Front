import { describe, expect, it } from 'vitest';
import { validate } from '../validate.js';
import { scheduleFormSchema } from './schedule.schema.js';

const day = (name, overrides = {}) => ({ name, blocks: ['09:00', '09:30', '15:00'], starts: null, ...overrides });
const week = (overrides = {}) => [
  day('Lunes'),
  day('Martes'),
  day('Domingo', { blocks: [] }),
].map((item) => ({ ...item, ...(overrides[item.name] || {}) }));

describe('scheduleFormSchema', () => {
  it('accepts a week with a closed day and a day with its own start times', () => {
    expect(validate(scheduleFormSchema, week({ Martes: { starts: ['09:00'] } }))).toBeNull();
  });

  it('rejects an empty list of own start times, naming the first such day', () => {
    expect(validate(scheduleFormSchema, week({ Martes: { starts: [] } })))
      .toBe('Martes: marca al menos una hora o usa el intervalo general');
    expect(validate(scheduleFormSchema, week({ Lunes: { starts: [] }, Martes: { starts: [] } })))
      .toBe('Lunes: marca al menos una hora o usa el intervalo general');
  });

  it('ignores the start times of a closed day', () => {
    expect(validate(scheduleFormSchema, week({ Domingo: { starts: [] } }))).toBeNull();
  });
});
