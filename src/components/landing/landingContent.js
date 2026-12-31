// Static content of the public landing (SPEC 38). Nothing here is fetched or persisted.
// The demo never mentions WhatsApp: it was removed from the product in SPEC 26.

/** The trades of the demo picker. `taken` slots are shown as booked and cannot be picked. */
export const TRADES = [
  {
    id: 'barberia',
    label: 'Barbería',
    business: 'Barbería Sur',
    service: 'Corte clásico',
    minutes: 30,
    slots: ['09:00', '09:30', '10:30', '11:00', '12:30', '16:00'],
    taken: ['09:30', '12:30'],
  },
  {
    id: 'estetica',
    label: 'Estética',
    business: 'Estudio Lumen',
    service: 'Limpieza facial',
    minutes: 60,
    slots: ['09:00', '10:00', '11:00', '14:00', '15:00', '17:00'],
    taken: ['10:00', '15:00'],
  },
  {
    id: 'consultorio',
    label: 'Consultorio',
    business: 'Consultorio Norte',
    service: 'Consulta de nutrición',
    minutes: 45,
    slots: ['08:00', '08:45', '09:30', '10:15', '15:00', '15:45'],
    taken: ['08:45', '15:00'],
  },
  {
    id: 'tatuajes',
    label: 'Tatuajes',
    business: 'Tinta Viva',
    service: 'Sesión de tatuaje',
    minutes: 120,
    slots: ['10:00', '12:00', '14:00', '16:00', '18:00', '20:00'],
    taken: ['12:00', '18:00'],
  },
];

/** The five questions of SPEC 38, answered with what the product already does (SPECS 18, 37, 51). */
export const FAQ = [
  {
    question: '¿Me cobran durante la prueba?',
    answer: 'No. 21 días gratis, sin tarjeta. Al terminar eliges un plan para seguir.',
  },
  {
    question: '¿Cómo cancelo?',
    answer: 'Durante la prueba no hay nada que cancelar: si no elegís un plan, no se cobra nada. Con un plan pago, cancelás desde tu panel, en Plan.',
  },
  {
    question: '¿Mis clientes necesitan crear cuenta?',
    answer: 'No. Reservan desde tu página con su nombre y su correo, y reciben la confirmación al instante.',
  },
  {
    question: '¿Necesito instalar algo?',
    answer: 'No. Todo funciona en el navegador. Si querés, podés instalar tu panel en el celular como una app.',
  },
  {
    question: '¿Quién ve los datos de mis clientes?',
    answer: 'Solo tu negocio. Tus clientes, tus usuarios y tu plan no se comparten con ningún otro negocio.',
  },
];

/** Contact of BookingApp shown in the footer. WhatsApp in international format, no "+". A null field is not shown. */
export const CONTACT = {
  email: 'jrvn.dev@gmail.com',
  whatsapp: null, // No phone: the owner chose the email only (SPEC 49, 2026-12-29)
};

/** The live board of SPEC 40: a new sample booking every 4 s, 5 rows on screen. */
export const BOARD_INTERVAL_MS = 4000;
export const BOARD_ROWS = 5;

/** True facts of the product (SPEC 40), not metrics. `from` is where the count starts. */
export const PRODUCT_FACTS = [
  { value: 21, label: 'días gratis' },
  { value: 4, label: 'rubros' },
  { value: 24, suffix: ' h', label: 'reservando' },
  { value: 0, from: 30, label: 'mensajes a mano' },
];

/**
 * The real screens of "Cómo funciona" (SPEC 39), in `public/landing/`. `src` has no extension: the
 * image serves `${src}.webp` and `${src}@2x.webp`. Width and height are the 1x size.
 * Regenerate them with `npm run shots` and `node marketing/landing-webp.mjs`.
 */
export const SCREENS = {
  customer: [
    { src: '/landing/customer-service', alt: 'Elegir un servicio', width: 390, height: 844 },
    { src: '/landing/customer-time', alt: 'Elegir fecha, profesional y hora', width: 390, height: 844 },
    { src: '/landing/customer-done', alt: 'Reserva confirmada', width: 390, height: 844 },
  ],
  owner: [
    { src: '/landing/owner-dashboard', alt: 'Panel con las reservas del día', width: 1366, height: 820 },
    { src: '/landing/owner-bookings', alt: 'Lista de reservas', width: 1366, height: 820 },
  ],
};

/**
 * "Un día en tu agenda" (SPEC 39): the five features of the old "Qué incluye" list, each one once
 * (`feature`), anchored to a moment of the day. Only what the product does: no WhatsApp (SPEC 26).
 */
export const AGENDA_DAY = [
  {
    time: '23:40',
    title: 'Un cliente reserva mientras dormís',
    feature: 'Una página para compartir',
    detail: 'Entra a tu enlace, ve tus servicios y tu disponibilidad real, y elige su hora.',
  },
  {
    time: '23:40',
    title: 'Le llega la confirmación',
    feature: 'Reservas con confirmación por correo',
    detail: 'Recibe el correo al instante. Vos no escribís nada.',
  },
  {
    time: '08:00',
    title: 'Sale el recordatorio de la cita',
    feature: 'Recordatorios antes de la cita',
    detail: 'Tu cliente se acuerda de venir y tenés menos ausencias.',
  },
  {
    time: '10:00',
    title: 'Cada uno atiende con su agenda',
    feature: 'Tu equipo, tus locales, tus horarios',
    detail: 'Cada profesional con su agenda; cada local con su horario.',
  },
  {
    time: 'Siempre',
    title: 'Tus datos son solo tuyos',
    feature: 'Cada negocio con sus datos',
    detail: 'Tus clientes, tus usuarios y tu plan no se comparten con ningún otro negocio.',
  },
];

/** The free trial with no card (SPECS 39 and 51) as three days. */
export const TRIAL_STEPS = [
  { day: 1, title: 'Creás tu negocio', detail: 'Sin tarjeta. No se cobra nada.' },
  { day: 21, title: 'Último día de la prueba', detail: 'Tenés todo el plan Pro hasta hoy.' },
  { day: 22, title: 'Elegís un plan', detail: 'Para seguir recibiendo reservas.' },
];
