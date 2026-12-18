import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AgendaDay from './AgendaDay.jsx';
import { AGENDA_DAY } from './landingContent.js';

// The five features the old "Qué incluye" list showed (SPEC 39: each one appears once).
const FEATURES = [
  'Reservas con confirmación por correo',
  'Una página para compartir',
  'Tu equipo, tus locales, tus horarios',
  'Recordatorios antes de la cita',
  'Cada negocio con sus datos',
];

describe('AgendaDay (SPEC 39)', () => {
  it('tells the day as an ordered list, one entry per moment, each with its time', () => {
    render(<AgendaDay />);
    const region = screen.getByRole('region', { name: 'Un día en tu agenda' });
    const entries = within(region).getAllByRole('listitem');
    expect(entries).toHaveLength(AGENDA_DAY.length);
    AGENDA_DAY.forEach((entry, index) => {
      expect(entries[index]).toHaveTextContent(entry.time);
      expect(entries[index]).toHaveTextContent(entry.title);
    });
  });

  it('names every current feature exactly once', () => {
    const { container } = render(<AgendaDay />);
    FEATURES.forEach((feature) => {
      expect(container.textContent.split(feature).length - 1).toBe(1);
    });
  });

  it('never mentions WhatsApp', () => {
    const { container } = render(<AgendaDay />);
    expect(container.textContent).not.toMatch(/whatsapp/i);
  });
});
