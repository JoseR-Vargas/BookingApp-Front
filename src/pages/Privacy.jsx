// Privacy policy (SPEC 38). DRAFT written by the agent: pending legal review by the owner.

import LegalPage from '../components/landing/LegalPage.jsx';

const SECTIONS = [
  {
    title: '1. Qué datos se tratan',
    paragraphs: [
      'Del negocio: nombre, datos de contacto, usuarios del panel, servicios, profesionales, locales y horarios.',
      'De los clientes del negocio: nombre, correo electrónico y los datos de cada reserva (servicio, fecha, hora y profesional).',
      'Los datos de pago los procesa Mercado Pago. BookingApp no almacena números de tarjeta.',
    ],
  },
  {
    title: '2. Para qué se usan',
    paragraphs: [
      'Para prestar el servicio: mostrar la disponibilidad, registrar reservas, enviar confirmaciones y recordatorios por correo y gestionar la suscripción del negocio.',
      'Los datos no se venden ni se usan para publicidad de terceros.',
    ],
  },
  {
    title: '3. Quién accede',
    paragraphs: [
      'Cada negocio accede solo a sus propios datos y a los de sus clientes. Ningún otro negocio puede verlos.',
      'Algunos proveedores tratan datos por cuenta de BookingApp para prestar el servicio, por ejemplo el alojamiento de la base de datos, el envío de correos y el cobro de las suscripciones.',
    ],
  },
  {
    title: '4. Cuánto tiempo se guardan',
    paragraphs: [
      'Los datos se conservan mientras la cuenta del negocio esté activa. Al cerrarla, se eliminan en un plazo razonable, salvo los que la ley obligue a conservar.',
    ],
  },
  {
    title: '5. Derechos',
    paragraphs: [
      'Toda persona puede pedir acceso, rectificación o eliminación de sus datos personales, conforme a la Ley N.º 18.331 de Protección de Datos Personales de Uruguay.',
      'Los clientes de un negocio pueden dirigir su pedido al negocio donde reservaron o a BookingApp por los medios de contacto publicados en este sitio.',
    ],
  },
  {
    title: '6. Cambios en esta política',
    paragraphs: [
      'Esta política puede cambiar. Los cambios relevantes se informan por correo a los titulares de las cuentas antes de entrar en vigencia.',
    ],
  },
];

export default function Privacy() {
  return <LegalPage title="Política de privacidad" updated="12 de diciembre de 2026" sections={SECTIONS} />;
}
