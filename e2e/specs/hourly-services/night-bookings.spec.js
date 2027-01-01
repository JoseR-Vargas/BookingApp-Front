// SPEC 57: in a location open around the clock, a booking may end the next day and nobody else gets that dawn.
// Local backend + throwaway Mongo; fake data only (see e2e/support/env.js).
import { test, expect } from '../../fixtures/test.js';
import { AdminConfigPage } from '../../pages/admin/AdminConfigPage.js';
import { BookingModal } from '../../pages/booking/BookingModal.js';
import { createApi } from '../../support/api.js';
import { nextWeekday } from '../../support/dates.js';
import { FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const RUN = Date.now().toString(36);
const PARTY = { name: `E2E Night ${RUN}`, description: 'Party package', price: 50000, duration: 340, professionalIds: ['alex-garcia'] };
const CLIENT = { name: `E2E Client ${RUN}`, email: `e2e+${RUN}@${FAKE_EMAIL_DOMAIN}`, phone: '+59800000000' };
const DAY = nextWeekday(3, 1);
const NEXT_DAY = new Date(Date.parse(DAY) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const ALL_DAY = {
  closed: false,
  blocks: Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`),
};

let api;
let serviceId;

test.beforeAll(async () => {
  api = await createApi();
  await api.assertThrowawayDatabase();
  await api.cleanup();
  await api.saveSchedule(Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((day) => [day, ALL_DAY])), 30);
});

test.afterAll(async () => {
  await api.cleanup({ serviceId });
  await api.dispose();
});

test('the client books a night that ends the next day, and that dawn is taken', async ({ context, page }) => {
  const admin = await AdminConfigPage.open(context);
  await admin.openTab('services');
  await admin.createService(PARTY);
  serviceId = (await api.adminCatalog()).services.find(({ name }) => name === PARTY.name).id;

  const modal = new BookingModal(page);
  await modal.open();
  await modal.chooseService(serviceId);
  await modal.setDate(DAY);
  await modal.professionalCard('alex-garcia').click();
  expect(await modal.slots()).toEqual(expect.arrayContaining(['18:30', '23:30']));
  await modal.pickTime('23:00');
  await modal.next();
  await modal.fillClient(CLIENT);
  await modal.confirm();
  expect((await api.bookings()).find((b) => b.date === DAY)).toMatchObject({ time: '23:00', totalDuration: 340 });

  await page.reload();
  await modal.open();
  await modal.chooseService(serviceId);
  await modal.setDate(NEXT_DAY);
  await modal.professionalCard('alex-garcia').click();
  expect((await modal.slots()).filter((time) => /^\d/.test(time))[0]).toBe('05:00');
});
