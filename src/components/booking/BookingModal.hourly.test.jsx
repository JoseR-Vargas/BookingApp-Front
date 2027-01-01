// SPEC 56: a service by the hour, from the card to the payload.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../test/catalogFixture.js';
import { CatalogTestProvider } from '../../test/CatalogTestProvider.jsx';

vi.mock('../../ui/toast.js', () => ({
  toast: { show: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('../../services/bookingService.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getAvailability: vi.fn(),
  checkAvailability: vi.fn(),
  createBooking: vi.fn(),
}));

import { checkAvailability, createBooking, getAvailability } from '../../services/bookingService.js';
import { BookingProvider } from '../../state/bookingState.jsx';
import { toast } from '../../ui/toast.js';
import BookingModal from './BookingModal.jsx';

vi.setConfig({ testTimeout: 20000 });

const DATE = '2030-01-07';
const NOTICE = 'Este servicio se reserva por horas: no se combina con otros servicios.';
const VAN = {
  id: 'van', name: 'Van', description: 'Van de fiesta', price: 10000, duration: 120, maxDuration: 180, pricing: 'hourly', professionals: [], icon: 'i', mode: 'location',
};
const PREFILL = { serviceId: 'van', date: DATE, time: '15:00' };

const renderModal = (props) => render(
  <CatalogTestProvider value={{ ...CATALOG, services: [...CATALOG.services, VAN] }}>
    <BookingProvider>
      <BookingModal open onClose={() => {}} {...props} />
    </BookingProvider>
  </CatalogTestProvider>,
);

async function fillAndConfirm(user) {
  await user.type(screen.getByLabelText('Nombre completo'), 'Juan Pérez');
  await user.type(screen.getByLabelText('Dirección de email'), 'juan@example.com');
  await user.type(screen.getByLabelText('Número de teléfono'), '+598 98 114 696');
  await user.click(screen.getByRole('checkbox', { name: /Acepto los/ }));
  await user.click(screen.getByRole('button', { name: /Confirmar Reserva/ }));
}

// 15:00 is free for up to two and a half hours; 12:00 for all of them.
beforeEach(() => {
  getAvailability.mockImplementation(async (date, ids, { duration }) => ({
    date,
    closed: false,
    mode: 'location',
    professionals: [],
    times: ['12:00', ...(duration <= 150 ? ['15:00'] : [])].map((time) => ({ time, professionals: [] })),
  }));
  checkAvailability.mockResolvedValue(true);
  createBooking.mockResolvedValue({ _id: 'b1' });
});

afterEach(() => vi.clearAllMocks());

describe('BookingModal by the hour', () => {
  it('shows the price per hour and the minimum, and is never combined', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal();
    const van = await screen.findByTestId('service-card-van');
    const basic = screen.getByTestId('service-card-servicio-basico');
    expect(van).toHaveTextContent('por hora');
    expect(van).toHaveTextContent('Mínimo 2 h');
    expect(basic).toHaveTextContent('60 minutos');

    await user.click(van);
    expect(within(basic).getByText(NOTICE)).toBeInTheDocument();
    expect(basic).toBeDisabled();
    await user.click(van);
    await user.click(basic);
    expect(van).toBeDisabled();
    expect(within(van).getByText(NOTICE)).toBeInTheDocument();
  });

  it('a turn of the public page opens where the hours are chosen, and books them', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal({ prefill: PREFILL });
    await screen.findByRole('heading', { name: 'Fecha y Hora' });
    const hours = screen.getByTestId('chosen-hours');
    const info = screen.getByTestId('selected-service-info');
    expect(hours).toHaveTextContent('2 h');
    expect(hours).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Quitar media hora' })).toBeDisabled();
    expect(info).toHaveTextContent(/20.?000/);

    // With the keyboard.
    screen.getByRole('button', { name: 'Agregar media hora' }).focus();
    await user.keyboard('{Enter}');
    expect(hours).toHaveTextContent('2 h 30 min');
    expect(info).toHaveTextContent(/25.?000/);
    await waitFor(() => expect(getAvailability).toHaveBeenLastCalledWith(DATE, ['van'], expect.objectContaining({ duration: 150 })));
    await waitFor(() => expect(info).toHaveTextContent('15:00'));

    await user.click(screen.getByRole('button', { name: /Siguiente/ }));
    await fillAndConfirm(user);
    await waitFor(() => expect(createBooking).toHaveBeenCalled());
    expect(checkAvailability).toHaveBeenCalledWith(DATE, '15:00', undefined, ['van'], undefined, 150);
    expect(createBooking.mock.calls[0][0].services).toEqual([{ id: 'van', duration: 150 }]);
    const confirmation = await screen.findByRole('dialog', { name: '¡Reserva Confirmada!' });
    expect(confirmation).toHaveTextContent('2 h 30 min');
    expect(confirmation).toHaveTextContent(/25.?000/);
  });

  it('drops a time that is not free for the new hours, and does not go on without one', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal({ prefill: PREFILL });
    await screen.findByRole('heading', { name: 'Fecha y Hora' });
    const more = screen.getByRole('button', { name: 'Agregar media hora' });
    await user.click(more);
    await user.click(more);
    expect(more).toBeDisabled();
    const info = screen.getByTestId('selected-service-info');
    await waitFor(() => expect(info).toHaveTextContent('Hora: No seleccionada'));

    await user.click(screen.getByRole('button', { name: /Siguiente/ }));
    expect(toast.error).toHaveBeenCalledWith('Por favor selecciona una hora');
    expect(screen.getByRole('heading', { name: 'Fecha y Hora' })).toBeVisible();
  });
});
