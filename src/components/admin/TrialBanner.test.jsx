import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TrialBanner from './TrialBanner.jsx';

describe('TrialBanner', () => {
  it('renders nothing for a business without a trial', () => {
    const { container } = render(<TrialBanner trial={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the days left and the bookings made', () => {
    render(<TrialBanner trial={{ daysLeft: 9, bookingsMade: 4, bookingQuota: 20, blocked: false }} />);
    expect(screen.getByRole('status')).toHaveTextContent('te quedan 9 días y 4 de 20 reservas');
  });

  it('uses the singular for the last day', () => {
    render(<TrialBanner trial={{ daysLeft: 1, bookingsMade: 0, bookingQuota: 20, blocked: false }} />);
    expect(screen.getByRole('status')).toHaveTextContent('te quedan 1 día y');
  });

  it('shows only the days when the trial has no cap of bookings (spec 32)', () => {
    render(<TrialBanner trial={{ daysLeft: 21, bookingsMade: 3, bookingQuota: null, blocked: false }} />);
    expect(screen.getByRole('status')).toHaveTextContent('te quedan 21 días.');
    expect(screen.getByRole('status')).not.toHaveTextContent('reservas');
  });

  it('says that the clients no longer see the business, and what to do, when the trial is over', () => {
    render(<TrialBanner trial={{ daysLeft: 0, bookingsMade: 20, bookingQuota: null, blocked: true }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Tu prueba gratuita terminó.');
    expect(screen.getByRole('alert')).toHaveTextContent('tus clientes ya no ven tu negocio');
    expect(screen.getByRole('alert')).toHaveTextContent('Elige un plan en Configuración');
  });

  it('says nothing once the business pays a plan, even if its trial dates are in the past (spec 33)', () => {
    const { container } = render(<TrialBanner trial={{ daysLeft: 0, bookingsMade: 3, bookingQuota: null, blocked: true }} plan={{ planId: 'pro', status: 'active' }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('still warns while the plan is only the trial of Pro', () => {
    render(<TrialBanner trial={{ daysLeft: 5, bookingsMade: 0, bookingQuota: null, blocked: false }} plan={{ planId: 'pro', status: 'trialing' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('te quedan 5 días.');
  });
});
