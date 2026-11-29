import { describe, expect, it } from 'vitest';
import { STEPS, isStepDone, pendingSteps } from './progress.js';

const empty = { services: [], professionals: [] };
const full = { services: [{ id: 's' }], professionals: [{ id: 'p' }] };

describe('the four first steps (spec 28)', () => {
  it('are named Tu servicio, Tu equipo, Tus horarios and Tu página pública, in that order', () => {
    expect(STEPS.map((step) => step.title)).toEqual(['Tu servicio', 'Tu equipo', 'Tus horarios', 'Tu página pública']);
  });

  it('count the service and the team from the data', () => {
    expect(isStepDone('services', empty, new Set())).toBe(false);
    expect(isStepDone('services', full, new Set())).toBe(true);
    expect(isStepDone('professionals', empty, new Set())).toBe(false);
    expect(isStepDone('professionals', full, new Set())).toBe(true);
  });

  it('count the hours and the public page only once they were saved', () => {
    expect(isStepDone('schedule', full, new Set())).toBe(false);
    expect(isStepDone('schedule', full, new Set(['schedule']))).toBe(true);
    expect(isStepDone('share', full, new Set(['schedule']))).toBe(false);
    expect(isStepDone('share', full, new Set(['share']))).toBe(true);
  });

  it('list what is pending, in order, and nothing when the four are done', () => {
    expect(pendingSteps(full, new Set()).map((step) => step.key)).toEqual(['schedule', 'share']);
    expect(pendingSteps(full, new Set(['schedule', 'share']))).toEqual([]);
    expect(pendingSteps(null, new Set()).map((step) => step.key)).toEqual(['services', 'professionals', 'schedule', 'share']);
  });
});
