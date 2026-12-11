import { describe, expect, it } from 'vitest';
import { previewOf } from './reminderTemplate.js';

const STORED = 'Hola {cliente}, te recordamos tu cita en {negocio}: {fecha} a las {hora} con {profesional}. Si necesitas cancelar, entra aquí: {cancelar}';

describe('previewOf', () => {
  it('shows the message as a client reads it, with sample data and no marker left', () => {
    const preview = previewOf(STORED);
    expect(preview).toBe('Hola María, te recordamos tu cita en Tu negocio: jueves 12 de enero a las 15:00 con Juan. Si necesitas cancelar, entra aquí: Cancelar mi cita');
    expect(preview).not.toMatch(/[{}]/);
  });

  it('uses the real name of the business when it is known', () => {
    expect(previewOf('En {negocio}', 'Barbería Sur')).toBe('En Barbería Sur');
  });

  it('shows nothing, and does not break, when the backend sends no message', () => {
    expect(previewOf(undefined)).toBe('');
  });

  it('never shows a marker it does not know', () => {
    expect(previewOf('Hola {otra}')).toBe('Hola ');
  });
});
