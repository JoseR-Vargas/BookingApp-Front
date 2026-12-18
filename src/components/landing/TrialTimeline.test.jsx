import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TrialTimeline from './TrialTimeline.jsx';

describe('TrialTimeline (SPEC 39)', () => {
  it('shows day 1, day 21 and day 22 in order, inside the trial terms', () => {
    render(<TrialTimeline trialDays={21} />);
    const terms = screen.getByTestId('trial-terms');
    const steps = within(terms).getAllByRole('listitem');
    expect(steps.map((step) => within(step).getByText(/^Día \d+$/).textContent)).toEqual(['Día 1', 'Día 21', 'Día 22']);
    expect(steps[0]).toHaveTextContent('Autorizás la tarjeta');
    expect(steps[0]).toHaveTextContent('No se cobra nada.');
    expect(steps[1]).toHaveTextContent('Último día para cancelar');
    expect(steps[2]).toHaveTextContent('Primer cobro');
  });

  it('keeps the plain words about the card and the cancellation', () => {
    render(<TrialTimeline trialDays={21} />);
    const terms = screen.getByTestId('trial-terms');
    expect(terms).toHaveTextContent('Te pedimos una tarjeta para empezar');
    expect(terms).toHaveTextContent('No se cobra nada durante 21 días');
    expect(terms).toHaveTextContent('Cancela antes y no pagas');
  });
});
