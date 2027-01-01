// SPEC 56: the admin offers a service by the hour next to a package, and the client books either of them.
// Local backend + throwaway Mongo; fake data only (see e2e/support/env.js).
import { test, expect } from '../../fixtures/test.js';
import { AdminConfigPage } from '../../pages/admin/AdminConfigPage.js';
import { BookingModal } from '../../pages/booking/BookingModal.js';
import { createApi } from '../../support/api.js';
import { nextWeekday } from '../../support/dates.js';
import { FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const RUN = Date.now().toString(36);
const VAN = { name: `E2E Van ${RUN}`, description: 'Party van', price: 10000, minHours: 2, maxHours: 8, professionalIds: ['alex-garcia'] };
const PACK = { name: `E2E Pack ${RUN}`, description: 'Party package', price: 50000, duration: 240, professionalIds: ['alex-garcia'] };
const CLIENT = { name: `E2E Client ${RUN}`, email: `e2e+${RUN}@${FAKE_EMAIL_DOMAIN}`, phone: '+59800000000' };
const DAY = nextWeekday(3, 1);

let api;
const ids = {};

test.describe.configure({ mode: 'serial' });

test.describe('services by the hour, end to end', () => {
  const bookingAt = async (time) => (await api.bookings()).find((b) => b.date === DAY && b.time === time);

  test.beforeAll(async () => {
    api = await createApi();
    await api.assertThrowawayDatabase();
    await api.cleanup();
  });

  test.afterAll(async () => {
    await api.cleanup({ serviceId: ids.van });
    await api.cleanup({ serviceId: ids.pack });
    await api.dispose();
  });

  test('the admin creates both, and reopens the hours as they were saved', async ({ context }) => {
    const admin = await AdminConfigPage.open(context);
    await admin.openTab('services');
    await admin.createService(VAN);
    await admin.createService(PACK);
    const { services } = await api.adminCatalog();
    ids.van = services.find(({ name }) => name === VAN.name).id;
    ids.pack = services.find(({ name }) => name === PACK.name).id;

    await expect(admin.row('service', VAN.name)).toContainText('2 h a 8 h');
    await admin.page.getByTestId(`service-edit-${ids.van}`).click();
    await expect(admin.page.getByTestId('service-min-hours-input')).toHaveValue('2');
    await expect(admin.page.getByTestId('service-max-hours-input')).toHaveValue('8');
  });

  test('the client books 3 hours', async ({ page }) => {
    const modal = new BookingModal(page);
    await modal.open();
    await modal.serviceCard(ids.van).click();
    await expect(modal.serviceCard(ids.pack)).toBeDisabled();
    await modal.next();

    const hours = modal.dialog.getByTestId('chosen-hours');
    await expect(hours).toHaveText('2 h');
    await modal.setDate(DAY);
    await modal.professionalCard('alex-garcia').click();
    expect(await modal.slots()).toContain('18:00');

    const more = modal.dialog.getByRole('button', { name: 'Agregar media hora' });
    await more.click();
    await more.click();
    await expect(hours).toHaveText('3 h');
    await expect(modal.timeField.locator('option', { hasText: '18:00' })).toHaveCount(0);
    expect(await modal.slots()).toContain('17:00');

    await modal.pickTime('15:00');
    await modal.next();
    await modal.fillClient(CLIENT);
    const confirmation = await modal.submit();
    await expect(confirmation).toContainText('3 h');

    expect(await bookingAt('15:00')).toMatchObject({
      totalPrice: 30000,
      totalDuration: 180,
      slots: ['15:00', '15:30', '16:00', '16:30', '17:00', '17:30'],
    });
  });

  test('the client books the package of the same business', async ({ page }) => {
    const modal = new BookingModal(page);
    await modal.open();
    await modal.chooseService(ids.pack);
    await expect(modal.dialog.getByText('Cantidad de horas')).toHaveCount(0);
    await modal.setDate(DAY);
    await modal.professionalCard('alex-garcia').click();
    const slots = await modal.slots();
    expect(slots).toContain('11:00');
    expect(slots).not.toContain('11:30'); // it would run into the 3 hours from 15:00
    await modal.pickTime('11:00');
    await modal.next();
    await modal.fillClient(CLIENT);
    await modal.confirm();
    expect(await bookingAt('11:00')).toMatchObject({ totalPrice: 50000, totalDuration: 240 });
  });
});
