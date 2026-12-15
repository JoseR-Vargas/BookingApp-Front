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

/** The five questions of SPEC 38, answered with what the product already does (SPECS 18, 35, 37). */
export const FAQ = [
  {
    question: '¿Me cobran durante la prueba?',
    answer: 'No. Autorizás tu tarjeta en Mercado Pago y no se cobra nada durante 21 días. El primer cobro es el día 22.',
  },
  {
    question: '¿Cómo cancelo?',
    answer: 'Desde tu panel, en Plan. Si cancelás antes del día 22, no se cobra nada.',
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
  email: null, // No email: the owner chose WhatsApp only (2026-12-12)
  whatsapp: '59898115693',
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
