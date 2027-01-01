// SPEC 52: the admin creates a service without professionals and the client books it directly, against
// the location. Local backend + throwaway Mongo; fake data only (see e2e/support/env.js).
import { test, expect } from '../../fixtures/test.js';
import { AdminConfigPage } from '../../pages/admin/AdminConfigPage.js';
import { BookingModal } from '../../pages/booking/BookingModal.js';
import { createApi } from '../../support/api.js';
import { nextWeekday } from '../../support/dates.js';
import { FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const RUN = Date.now().toString(36);
const SERVICE = { name: `E2E Court ${RUN}`, description: 'One hour of court', price: 5000, duration: 60, professionalIds: [] };
const CLIENT = { name: `E2E Client ${RUN}`, email: `e2e+${RUN}@${FAKE_EMAIL_DOMAIN}`, phone: '+59800000000' };
const NOTICE = 'Este servicio se reserva aparte: no se combina con servicios con profesional.';
const DAY = nextWeekday(3, 1);
const TIME = '15:00';

let api;
let serviceId;

test.describe.configure({ mode: 'serial' });

test.describe('services without professional, end to end', () => {
  const book = (data) => api.ctx.post('/api/bookings', { data: { client: CLIENT, date: DAY, time: TIME, ...data } });

  test.beforeAll(async () => {
    api = await createApi();
    await api.assertThrowawayDatabase();
    await api.cleanup();
  });

  test.afterAll(async () => {
    await api.cleanup({ serviceId });
    await api.dispose();
  });

  test('the admin creates it with no professional', async ({ context }) => {
    const admin = await AdminConfigPage.open(context);
    await admin.openTab('services');
    await admin.page.getByRole('button', { name: 'Nuevo servicio' }).click();
    await expect(admin.page.getByText('Sin profesionales: el cliente reserva directo el servicio')).toBeVisible();
    await admin.page.getByRole('button', { name: 'Cancelar' }).click();
    await admin.createService(SERVICE);

    const service = (await api.adminCatalog()).services.find((candidate) => candidate.name === SERVICE.name);
    expect(service.professionals).toEqual([]);
    serviceId = service.id;
  });

  test('the client books it choosing only date and time', async ({ page }) => {
    const modal = new BookingModal(page);
    await modal.open();
    await expect(modal.serviceCard(serviceId)).toContainText(SERVICE.description);
    await modal.serviceCard(serviceId).click();
    await expect(modal.serviceCard('consulta-inicial')).toBeDisabled();
    await expect(modal.serviceCard('consulta-inicial')).toContainText(NOTICE);
    await modal.next();

    await expect(modal.dialog.getByText('Elige tu Profesional o Servicio')).toHaveCount(0);
    await modal.setDate(DAY);
    expect(await modal.slots()).toContain(TIME);
    await modal.pickTime(TIME);
    await modal.next();
    await modal.fillClient(CLIENT);
    const confirmation = await modal.submit();
    await expect(confirmation).toContainText(SERVICE.name);
    await expect(confirmation).not.toContainText('Profesional');

    const booking = (await api.bookings()).find((candidate) => candidate.date === DAY && candidate.time === TIME);
    expect(booking.professional).toBeNull();
  });

  test('nobody else takes that time at the location, but a professional is still free', async () => {
    const services = [{ id: serviceId }];
    const taken = await book({ services, time: '15:30' });
    expect(taken.status()).toBe(400);
    expect((await taken.json()).message).toContain('Ya existe una reserva');

    const availability = await api.availability(DAY, serviceId);
    expect(availability.mode).toBe('location');
    expect(availability.times.map(({ time }) => time)).not.toContain(TIME);

    const mixed = await book({ services: [...services, { id: 'consulta-inicial' }] });
    expect(mixed.status()).toBe(400);
    expect((await mixed.json()).message).toContain(NOTICE);

    const withProfessional = await book({ services: [{ id: 'consulta-inicial' }], professional: { id: 'alex-garcia' } });
    expect(withProfessional.status()).toBe(201);
    expect((await book({ services: [{ id: 'consulta-inicial' }] })).status()).toBe(400);
  });

  test('the panel lists it and filters it alone', async ({ context }) => {
    const admin = await AdminConfigPage.open(context);
    await admin.openBookings();
    await expect(admin.page.getByRole('row').filter({ hasText: SERVICE.name })).toContainText('Sin profesional');

    const filter = admin.page.getByRole('combobox', { name: /profesional/i });
    await filter.click();
    await filter.fill('Sin profesional');
    await admin.page.getByRole('option', { name: 'Sin profesional' }).click();
    await expect(admin.page.getByRole('row').filter({ hasText: SERVICE.name })).toBeVisible();
    await expect(admin.page.getByRole('row').filter({ hasText: 'Alex García' })).toHaveCount(0);
  });
});
