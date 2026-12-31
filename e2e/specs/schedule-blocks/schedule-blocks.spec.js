// SPEC 54: the admin marks the half hours of each day (gaps allowed) or the whole day; availability and
// the public page follow. Local backend + throwaway Mongo; fake data only (see e2e/support/env.js).
import { devices } from '@playwright/test';
import { test, expect } from '../../fixtures/test.js';
import { AdminConfigPage } from '../../pages/admin/AdminConfigPage.js';
import { createApi } from '../../support/api.js';
import { nextWeekday } from '../../support/dates.js';

const MONDAY = nextWeekday(1);
const TUESDAY = nextWeekday(2);
const RUN = Date.now().toString(36);

let api;
let hourServiceId;

test.describe.configure({ mode: 'serial' });

test.describe('hours of the day, end to end', () => {
  const slots = async (date, serviceId = 'consulta-inicial') =>
    (await api.availability(date, serviceId)).professionals.find((p) => p.id === 'alex-garcia').slots;
  const settings = (data) => api.ctx.put('/api/admin/public-availability', { headers: api.auth, data });

  test.beforeAll(async () => {
    api = await createApi();
    await api.assertThrowawayDatabase();
    await api.cleanup();
    const created = await api.ctx.post('/api/admin/services', {
      headers: api.auth,
      data: { name: `E2E Hour ${RUN}`, description: 'One hour', price: 10, duration: 60, professionals: ['alex-garcia'] },
    });
    expect(created.status()).toBe(201);
    hourServiceId = (await created.json()).id;
  });

  test.afterAll(async () => {
    await settings({ enabled: false, days: 7, serviceIds: null });
    await api.cleanup({ serviceId: hourServiceId });
    await api.dispose();
  });

  test('dragging opens a gap on Monday, and "Todo el día" opens Tuesday completely', async ({ context }) => {
    const admin = await AdminConfigPage.open(context);
    const { page } = admin;
    await admin.openTab('schedule');
    await expect(page.getByTestId('schedule-hours-1')).toHaveText('09:00–20:00');

    await admin.block(1, '12:00').hover();
    await page.mouse.down();
    await admin.block(1, '13:00').hover();
    await admin.block(1, '14:30').hover();
    await page.mouse.up();
    await admin.toggleBlock(1, '19:00');
    await admin.toggleBlock(1, '19:30');
    await expect(page.getByTestId('schedule-hours-1')).toHaveText('09:00–12:00 · 15:00–19:00');

    await page.getByTestId('schedule-all-day-2').check();
    await expect(page.getByTestId('schedule-hours-2')).toHaveText('Abierto las 24 horas');
    await admin.saveSchedule();
    await expect(page.getByText('Horarios guardados')).toBeVisible();

    const { weekly } = (await api.adminCatalog()).schedule;
    expect(weekly[1].blocks).toHaveLength(14);
    expect(weekly[2].blocks).toHaveLength(48);
    expect(weekly[0]).toEqual({ closed: true });
  });

  test('a booking fits only inside one stretch of the day', async () => {
    const half = await slots(MONDAY);
    expect(half).toEqual(expect.arrayContaining(['11:30', '15:00', '18:30']));
    for (const time of ['12:00', '14:30', '19:00']) expect(half).not.toContain(time);
    const hour = await slots(MONDAY, hourServiceId);
    expect(hour).toContain('11:00');
    expect(hour).not.toContain('11:30');

    expect(await slots(TUESDAY)).toEqual(expect.arrayContaining(['00:00', '23:30']));
    const hourAllDay = await slots(TUESDAY, hourServiceId);
    expect(hourAllDay).toContain('23:00');
    expect(hourAllDay).not.toContain('23:30');
  });

  test('the public page shows the stretches of each day', async ({ page }) => {
    expect((await settings({ enabled: true, days: 14, serviceIds: null })).status()).toBe(200);
    await page.goto('/n/principal/disponibilidad');
    await expect(page.getByTestId(`availability-hours-${MONDAY}`)).toHaveText('09:00–12:00 · 15:00–19:00');
    await expect(page.getByTestId(`availability-hours-${TUESDAY}`)).toHaveText('Abierto las 24 horas');
  });

  test.describe('on a phone', () => {
    const { defaultBrowserType, ...phone } = devices['Pixel 5'];
    test.use(phone);

    test('the grid fits the screen; a tap marks one block and a horizontal swipe several', async ({ context }) => {
      const { admin, page } = await openSchedule(context);
      await admin.block(0, '10:00').tap();
      await expect(page.getByTestId('schedule-hours-0')).toHaveText('10:00–10:30');

      // A real finger, through the browser's own touch handling (it may claim the gesture to scroll).
      const [from, to] = await Promise.all(['12:00', '14:00'].map((time) => admin.block(0, time).boundingBox()));
      const point = (box, x = 0) => ({ x: box.x + box.width / 2 + x, y: box.y + box.height / 2 });
      const cdp = await context.newCDPSession(page);
      const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', point(from));
      for (let step = 1; step <= 8; step += 1) await touch('touchMove', point(from, ((to.x - from.x) * step) / 8));
      await touch('touchEnd');
      await expect(page.getByTestId('schedule-hours-0')).toHaveText('10:00–10:30 · 12:00–14:30');

      const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
      expect(scroll).toBeLessThanOrEqual(width);
    });
  });
});

/** On a phone the sidebar is folded: the section is opened by its address. */
async function openSchedule(context) {
  const admin = await AdminConfigPage.open(context);
  const { page } = admin;
  await page.goto('/admin/config');
  await page.getByTestId('config-tab-schedule').tap();
  return { admin, page };
}
