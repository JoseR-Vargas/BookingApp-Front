// Terms of service (SPEC 38). DRAFT written by the agent: pending legal review by the owner.

import LegalPage from '../components/landing/LegalPage.jsx';

const SECTIONS = [
  {
    title: '1. Qué es BookingApp',
    paragraphs: [
      'BookingApp es un servicio en línea que permite a negocios (barberías, centros de estética, consultorios y otros) publicar sus servicios y horarios y recibir reservas de sus clientes.',
      'Al crear una cuenta, la persona que la crea declara que tiene capacidad para aceptar estos términos en nombre del negocio.',
    ],
  },
  {
    title: '2. Prueba gratis y planes',
    paragraphs: [
      'Los planes pagos incluyen una prueba gratis de 21 días. Para empezarla se autoriza una tarjeta a través de Mercado Pago; durante la prueba no se cobra nada.',
      'Si la suscripción no se cancela antes del día 22, Mercado Pago realiza el primer cobro del plan elegido y luego cobra cada mes de forma automática.',
      'Los precios vigentes se publican en la portada. Un cambio de precio se informa con anticipación por correo.',
    ],
  },
  {
    title: '3. Cancelación',
    paragraphs: [
      'La suscripción se puede cancelar en cualquier momento desde el panel del negocio. Si se cancela durante la prueba, no se cobra nada.',
      'Los períodos ya cobrados no se reembolsan, salvo que la ley aplicable disponga otra cosa.',
    ],
  },
  {
    title: '4. Uso aceptable',
    paragraphs: [
      'El negocio es responsable de la información que publica y de los datos de sus clientes que carga en el servicio.',
      'No está permitido usar BookingApp para actividades ilegales, para enviar comunicaciones no solicitadas ni para intentar acceder a datos de otros negocios.',
    ],
  },
  {
    title: '5. Disponibilidad y responsabilidad',
    paragraphs: [
      'BookingApp se presta tal como está. Se hacen esfuerzos razonables para mantenerlo disponible, pero puede haber interrupciones por mantenimiento o por causas ajenas.',
      'BookingApp no es responsable por las ausencias de los clientes ni por la relación comercial entre el negocio y sus clientes.',
    ],
  },
  {
    title: '6. Cambios en estos términos',
    paragraphs: [
      'Estos términos pueden cambiar. Los cambios relevantes se informan por correo al titular de la cuenta antes de entrar en vigencia.',
    ],
  },
];

export default function Terms() {
  return <LegalPage title="Términos y condiciones" updated="12 de diciembre de 2026" sections={SECTIONS} />;
}
