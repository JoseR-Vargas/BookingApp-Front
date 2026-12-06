import { describe, expect, it } from 'vitest';
import { MARKERS, previewOf, toFriendly, toTemplate } from './reminderTemplate.js';

const STORED = 'Hola {cliente}, te recordamos tu cita en {negocio}: {fecha} a las {hora} con {profesional}. Si necesitas cancelar, entra aquí: {cancelar}';

describe('reminderTemplate', () => {
  it('shows every marker in plain words, with no braces', () => {
    const shown = toFriendly(STORED);
    expect(shown).toBe('Hola [Nombre del cliente], te recordamos tu cita en [Nombre del negocio]: [Fecha] a las [Hora] con [Profesional]. Si necesitas cancelar, entra aquí: [Enlace para cancelar]');
    expect(shown).not.toMatch(/[{}]/);
  });

  it('stores what the owner sees back as the markers the backend knows, and the two are inverse', () => {
    expect(toTemplate(toFriendly(STORED))).toBe(STORED);
    for (const marker of MARKERS) {
      expect(toTemplate(`[${marker.label}]`)).toBe(`{${marker.key}}`);
    }
  });

  it('leaves alone text that is not a known marker, and a word half written', () => {
    expect(toTemplate('Hola [Otra cosa] y [Nombre del cl')).toBe('Hola [Otra cosa] y [Nombre del cl');
    expect(toFriendly('Hola [Otra cosa]')).toBe('Hola [Otra cosa]');
  });

  it('previews the message the way a client reads it, with sample data and no markers left', () => {
    const preview = previewOf(STORED, 'Barbería Sur');
    expect(preview).toContain('Hola María');
    expect(preview).toContain('Barbería Sur');
    expect(preview).not.toMatch(/[{}]/);
    expect(preview).toContain('Cancelar mi cita');
  });
});
