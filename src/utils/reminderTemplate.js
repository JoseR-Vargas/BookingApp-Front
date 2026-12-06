// The text of a reminder, the way an owner reads and writes it (spec 24). The backend stores it with markers
// in braces (`{cliente}`), which look like code to somebody who does not program: the panel shows and edits
// them in plain words (`[Nombre del cliente]`) and turns them back when it saves.

export const MARKERS = [
  { key: 'cliente', label: 'Nombre del cliente', sample: 'María' },
  { key: 'negocio', label: 'Nombre del negocio', sample: 'Tu negocio' },
  { key: 'fecha', label: 'Fecha', sample: 'jueves 12 de enero' },
  { key: 'hora', label: 'Hora', sample: '15:00' },
  { key: 'profesional', label: 'Profesional', sample: 'Juan' },
  { key: 'cancelar', label: 'Enlace para cancelar', sample: 'Cancelar mi cita' },
];

/** `{cliente}` -> `[Nombre del cliente]`: what the owner sees. */
export const toFriendly = (template) =>
  MARKERS.reduce((text, marker) => text.split(`{${marker.key}}`).join(`[${marker.label}]`), template);

/** `[Nombre del cliente]` -> `{cliente}`: what the backend stores. Anything else is left as written. */
export const toTemplate = (text) =>
  MARKERS.reduce((out, marker) => out.split(`[${marker.label}]`).join(`{${marker.key}}`), text);

/** The message as a client reads it, with sample data (the business name is the real one when it is known). */
export const previewOf = (template, businessName) =>
  MARKERS.reduce(
    (text, marker) => text.split(`{${marker.key}}`).join(marker.key === 'negocio' && businessName ? businessName : marker.sample),
    template,
  );
