import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TrialTimeline from './TrialTimeline.jsx';

describe('TrialTimeline (SPEC 39)', () => {
  it('shows day 1, day 21 and day 22 in order, inside the trial terms', () => {
    render(<TrialTimeline trialDays={21} />);
    const terms = screen.getByTestId('trial-terms');
    const steps = within(terms).getAllByRole('listitem');
    expect(steps.map((step) => within(step).getByText(/^Día \d+$/).textContent)).toEqual(['Día 1', 'Día 21', 'Día 22']);
    expect(steps[0]).toHaveTextContent('Creás tu negocio');
    expect(steps[0]).toHaveTextContent('Sin tarjeta. No se cobra nada.');
    expect(steps[1]).toHaveTextContent('Último día de la prueba');
    expect(steps[2]).toHaveTextContent('Elegís un plan');
  });

  it('says plainly that the trial asks for no card and a plan is chosen at the end (spec 51)', () => {
    render(<TrialTimeline trialDays={21} />);
    const terms = screen.getByTestId('trial-terms');
    expect(terms).toHaveTextContent('21 días gratis, sin tarjeta. Al terminar eliges un plan para seguir.');
    expect(terms).not.toHaveTextContent(/tarjeta para empezar|Mercado Pago/);
  });
});
