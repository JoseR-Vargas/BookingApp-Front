// The message of a reminder as a client reads it (spec 24). The message is fixed and the owner cannot edit it: the
// panel only shows it. The backend stores it with markers in braces (`{cliente}`), which look like code, so what is
// shown is the message with sample data in their place.

const SAMPLES = {
  cliente: 'María',
  negocio: 'Tu negocio',
  fecha: 'jueves 12 de enero',
  hora: '15:00',
  profesional: 'Juan',
  cancelar: 'Cancelar mi cita',
};

/** The message with sample data instead of the markers; a marker that is not known is left out of sight. */
export const previewOf = (template, businessName) =>
  (template ?? '').replace(/\{(\w+)\}/g, (_marker, key) => {
    if (key === 'negocio' && businessName) return businessName;
    return SAMPLES[key] ?? '';
  });
