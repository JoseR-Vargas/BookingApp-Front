// Default texts of the public home (SPEC 53). The backend only stores what the admin wrote; a text that
// is missing there shows the one below. Lengths mirror the backend rules.

export const HOME_DEFAULTS = Object.freeze({
  heroEyebrow: 'Reservas Online',
  // Without a saved title the hero shows the business name, and this only when there is none.
  heroTitle: 'Tu tiempo, nuestra prioridad',
  heroSubtitle: 'Reserva tu cita de forma rápida y sencilla. Profesionales certificados y atención personalizada.',
  reserveButton: 'Reservar Cita',
  servicesTitle: 'Profesionales a tu servicio',
  servicesSubtitle: 'Soluciones adaptadas a tus necesidades',
  cards: [
    {
      title: 'Consultoría',
      text: 'Evaluación personalizada y asesoramiento profesional para encontrar la mejor solución',
    },
    {
      title: 'Servicios Estándar',
      text: 'Atención completa con seguimiento y garantía de resultados en cada sesión',
    },
    {
      title: 'Premium',
      text: 'Experiencia exclusiva con prioridad de agenda y acompañamiento dedicado',
    },
  ],
  servicesButton: 'Reservar Cita Ahora',
  footerTagline: 'Tu tiempo, nuestra prioridad.',
});

export const HOME_MAX_LENGTHS = Object.freeze({
  heroEyebrow: 40,
  heroTitle: 60,
  heroSubtitle: 200,
  reserveButton: 30,
  servicesTitle: 60,
  servicesSubtitle: 120,
  servicesButton: 30,
  footerTagline: 80,
  cardTitle: 40,
  cardText: 160,
});

/** Every text of the home: the saved one or its default. `businessName` is the default title. */
export function resolveHomeTexts({ homeTexts, businessName } = {}) {
  const saved = homeTexts ?? {};
  return {
    ...HOME_DEFAULTS,
    heroTitle: businessName || HOME_DEFAULTS.heroTitle,
    ...saved,
    cards: HOME_DEFAULTS.cards.map((card, index) => ({ ...card, ...saved.cards?.[index] })),
  };
}
