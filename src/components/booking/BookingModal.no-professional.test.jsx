// SPEC 52: a service without professional is booked against the location.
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
const NOTICE = 'Este servicio se reserva aparte: no se combina con servicios con profesional.';
const COURT = {
  id: 'cancha', name: 'Cancha', description: 'Una hora de cancha', price: 5000, duration: 60, professionals: [], icon: 'i', mode: 'location',
};
const PREFILL = { serviceId: 'cancha', date: DATE, time: '12:00' };

const renderModal = (props) => render(
  <CatalogTestProvider value={{ ...CATALOG, services: [...CATALOG.services, COURT] }}>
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

beforeEach(() => {
  getAvailability.mockResolvedValue({
    date: DATE, closed: false, mode: 'location', professionals: [], times: [{ time: '12:00', professionals: [] }],
  });
  checkAvailability.mockResolvedValue(true);
  createBooking.mockResolvedValue({ _id: 'b1' });
});

afterEach(() => vi.clearAllMocks());

describe('BookingModal without professional', () => {
  it('shows the service without professionals and disables the other kind with the notice', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal();
    const court = await screen.findByTestId('service-card-cancha');
    const basic = screen.getByTestId('service-card-servicio-basico');
    expect(court).toHaveTextContent('Una hora de cancha');
    expect(court).not.toHaveTextContent('Profesionales');

    await user.click(court);
    expect(basic).toBeDisabled();
    expect(within(basic).getByText(NOTICE)).toBeInTheDocument();

    await user.click(court);
    await user.click(basic);
    expect(court).toBeDisabled();
    expect(within(court).getByText(NOTICE)).toBeInTheDocument();
  });

  it('skips the professional and offers the times of the location', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal({ prefill: PREFILL });
    await screen.findByRole('heading', { name: 'Tus Datos' });
    await user.click(screen.getByRole('button', { name: 'Anterior' }));

    expect(screen.queryByText('Elige tu Profesional o Servicio')).not.toBeInTheDocument();
    expect(await screen.findByTestId('selected-service-info')).not.toHaveTextContent('Profesional');
    await waitFor(() => expect(getAvailability).toHaveBeenCalledWith(DATE, ['cancha'], { timeout: 10000 }));
    expect(screen.getByTestId('selected-service-info')).toHaveTextContent('12:00');
  });

  it('books without professional and confirms without its line', async () => {
    const user = userEvent.setup({ delay: null });
    renderModal({ prefill: PREFILL });
    await screen.findByRole('heading', { name: 'Tus Datos' });
    await fillAndConfirm(user);

    const confirmed = await screen.findByRole('dialog', { name: '¡Reserva Confirmada!' });
    expect(confirmed).not.toHaveTextContent('Profesional');
    expect(createBooking.mock.calls[0][0]).not.toHaveProperty('professional');
    expect(createBooking.mock.calls[0][0]).toMatchObject({ services: [{ id: 'cancha' }], time: '12:00' });
  });

  it('tells that the time was taken without naming anyone', async () => {
    checkAvailability.mockResolvedValue(false);
    const user = userEvent.setup({ delay: null });
    renderModal({ prefill: PREFILL });
    await screen.findByRole('heading', { name: 'Tus Datos' });
    await fillAndConfirm(user);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      `Lo sentimos, ya hay una reserva para ${DATE} a las 12:00. Por favor selecciona otra hora.`,
    ));
    expect(createBooking).not.toHaveBeenCalled();
  });
});
