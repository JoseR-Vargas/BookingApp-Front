import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookingDemo from './BookingDemo.jsx';
import { TRADES } from './landingContent.js';

const barber = TRADES[0];

afterEach(() => vi.restoreAllMocks());

const pickDayAndTime = async (user, day = 'Mar 3', time = '11:00') => {
  await user.click(screen.getByRole('button', { name: day }));
  await user.click(screen.getByRole('button', { name: time }));
};

describe('BookingDemo (SPEC 38): a sample booking anyone can try', () => {
  it('shows the business and the service of the trade', () => {
    render(<BookingDemo trade={barber} />);
    expect(screen.getByText('Barbería Sur')).toBeInTheDocument();
    expect(screen.getByText('Corte clásico · 30 min')).toBeInTheDocument();
  });

  it('marks the picked day and time as pressed', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    await pickDayAndTime(user);
    expect(screen.getByRole('button', { name: 'Mar 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '11:00' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Lun 2' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('does not let a taken time be picked', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    const taken = screen.getByRole('button', { name: '09:30 (ocupado)' });
    expect(taken).toBeDisabled();
    await user.click(taken);
    expect(taken).toHaveAttribute('aria-pressed', 'false');
  });

  it('only confirms once a day and a time are picked', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    const confirm = screen.getByRole('button', { name: 'Confirmar reserva' });
    expect(confirm).toBeDisabled();
    await pickDayAndTime(user);
    expect(confirm).toBeEnabled();
  });

  it('shows the confirmation email and the email reminder with the picked service, day and time', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    await pickDayAndTime(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));

    const notices = screen.getByRole('status');
    expect(notices).toHaveAttribute('aria-live', 'polite');
    const confirmation = within(notices).getByRole('article', { name: 'Tu reserva está confirmada' });
    expect(confirmation).toHaveTextContent('Corte clásico');
    expect(confirmation).toHaveTextContent('Mar 3');
    expect(confirmation).toHaveTextContent('11:00');
    const reminder = within(notices).getByRole('article', { name: 'Recordatorio de tu turno' });
    expect(reminder).toHaveTextContent('Mañana a las 11:00 tenés tu turno');
  });

  it('never mentions WhatsApp', async () => {
    const user = userEvent.setup();
    const { container } = render(<BookingDemo trade={barber} />);
    await pickDayAndTime(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
    expect(container.textContent).not.toMatch(/whatsapp/i);
  });

  it('makes no network call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    await pickDayAndTime(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('"Probar otra vez" leaves the demo as it was on arrival', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    await pickDayAndTime(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
    await user.click(screen.getByRole('button', { name: 'Probar otra vez' }));

    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mar 3' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '11:00' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Confirmar reserva' })).toBeDisabled();
  });

  it('can be completed with the keyboard alone', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    screen.getByRole('button', { name: 'Mar 3' }).focus();
    await user.keyboard('{Enter}');
    screen.getByRole('button', { name: '11:00' }).focus();
    await user.keyboard(' ');
    screen.getByRole('button', { name: 'Confirmar reserva' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('article', { name: 'Tu reserva está confirmada' })).toBeInTheDocument();
  });

  it('animates the notices only when motion is allowed', async () => {
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} />);
    await pickDayAndTime(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
    screen.getAllByRole('article').forEach((notice) => {
      const animations = notice.className.split(/\s+/).filter((name) => name.includes('animate-'));
      expect(animations.length).toBeGreaterThan(0);
      animations.forEach((name) => expect(name.startsWith('motion-safe:')).toBe(true));
    });
  });

  it('tells the parent the confirmed booking, and null when it starts over (SPEC 40)', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<BookingDemo trade={barber} onConfirm={onConfirm} />);
    await pickDayAndTime(user);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
    expect(onConfirm).toHaveBeenLastCalledWith({ time: '11:00', service: 'Corte clásico', business: 'Barbería Sur' });
    await user.click(screen.getByRole('button', { name: 'Probar otra vez' }));
    expect(onConfirm).toHaveBeenLastCalledWith(null);
  });
});
