// ===== PROGRESS OF THE FIRST STEPS (spec 28) =====
// The four steps of a new business: 1. Tu servicio, 2. Tu equipo, 3. Tus horarios, 4. Tu página
// pública. A step is done when its data exists (a service, a professional) or when the owner saved it
// in this visit (hours and public page always have defaults, so only a save says they were looked at).

export const STEPS = [
  { key: 'services', title: 'Tu servicio', help: 'Qué ofreces, cuánto dura y cuánto cuesta.' },
  { key: 'professionals', title: 'Tu equipo', help: 'Las personas que atienden. Puedes agregar más después.' },
  { key: 'schedule', title: 'Tus horarios', help: 'Los días y horas en que atiendes.' },
  { key: 'share', title: 'Tu página pública', help: 'Qué días y servicios ve tu cliente para reservar.' },
];

/** Whether a step is done, from the catalog and the steps saved in this visit. */
export function isStepDone(key, catalog, saved) {
  if (key === 'services') return Boolean(catalog && catalog.services && catalog.services.length > 0);
  if (key === 'professionals') return Boolean(catalog && catalog.professionals && catalog.professionals.length > 0);
  return saved.has(key);
}

/** The steps not done yet, in order. */
export function pendingSteps(catalog, saved) {
  return STEPS.filter((step) => !isStepDone(step.key, catalog, saved));
}
