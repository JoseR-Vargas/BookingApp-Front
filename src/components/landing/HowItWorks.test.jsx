import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import HowItWorks from './HowItWorks.jsx';

const panel = () => screen.getByRole('tabpanel');
const images = () => within(panel()).getAllByRole('img');

describe('HowItWorks (SPEC 39)', () => {
  it('is the section the header points at', () => {
    const { container } = render(<HowItWorks />);
    const section = container.querySelector('#como-funciona');
    expect(section).not.toBeNull();
    expect(section).toHaveClass('scroll-mt-24');
    expect(screen.getByRole('region', { name: 'Cómo funciona' })).toBe(section);
  });

  it('starts on "Tu cliente": three screens in phone frames', () => {
    render(<HowItWorks />);
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tu cliente' })).toHaveAttribute('aria-selected', 'true');
    expect(images().map((image) => image.getAttribute('alt'))).toEqual([
      'Elegir un servicio',
      'Elegir fecha, profesional y hora',
      'Reserva confirmada',
    ]);
    images().forEach((image) => expect(image.closest('[data-device]')).toHaveAttribute('data-device', 'phone'));
  });

  it('shows the two owner screens in desktop frames when "Vos" is clicked', async () => {
    render(<HowItWorks />);
    await userEvent.click(screen.getByRole('tab', { name: 'Vos' }));
    expect(screen.getByRole('tab', { name: 'Vos' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Tu cliente' })).toHaveAttribute('aria-selected', 'false');
    expect(images().map((image) => image.getAttribute('alt'))).toEqual([
      'Panel con las reservas del día',
      'Lista de reservas',
    ]);
    images().forEach((image) => expect(image.closest('[data-device]')).toHaveAttribute('data-device', 'desktop'));
  });

  it('moves between the tabs with the arrow keys, focus included, and wraps around', async () => {
    render(<HowItWorks />);
    const customer = screen.getByRole('tab', { name: 'Tu cliente' });
    const owner = screen.getByRole('tab', { name: 'Vos' });
    customer.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(owner).toHaveFocus();
    expect(owner).toHaveAttribute('aria-selected', 'true');
    expect(images()).toHaveLength(2);
    await userEvent.keyboard('{ArrowRight}');
    expect(customer).toHaveFocus();
    expect(images()).toHaveLength(3);
    await userEvent.keyboard('{ArrowLeft}');
    expect(owner).toHaveFocus();
    expect(images()).toHaveLength(2);
  });

  it('keeps only the selected tab in the tab order and ties each tab to its panel', () => {
    render(<HowItWorks />);
    const customer = screen.getByRole('tab', { name: 'Tu cliente' });
    const owner = screen.getByRole('tab', { name: 'Vos' });
    expect(customer).toHaveAttribute('tabindex', '0');
    expect(owner).toHaveAttribute('tabindex', '-1');
    expect(panel()).toHaveAttribute('id', customer.getAttribute('aria-controls'));
    expect(panel()).toHaveAttribute('aria-labelledby', customer.id);
  });
});
