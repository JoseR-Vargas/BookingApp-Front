// SPEC 20: accounts with roles. The owner of a business creates a staff and a viewer; each one logs in with
// email and password (cookie session) and sees only what its role allows. A deactivated account cannot enter.
import { test, expect } from '../../fixtures/test.js';
import { createApi } from '../../support/api.js';
import { nextWeekday } from '../../support/dates.js';
import { mongosh } from '../../support/mongo.js';
import { BACKEND_ORIGIN, E2E_OWNERS, FAKE_EMAIL_DOMAIN } from '../../support/env.js';

// The accounts of this spec (and of earlier aborted runs), with their sessions. The e2e owners the suite logs
// in with are kept: the rest of the suite (and this spec's own API calls) use their sessions.
const PURGE_ACCOUNTS = `
  const kept = ${JSON.stringify(Object.values(E2E_OWNERS).map((owner) => owner.email))};
  const ids = db.admin_users.find({ email: { $regex: /@example\\.invalid$/, $nin: kept } }).toArray().map((u) => u._id);
  db.admin_sessions.deleteMany({ userId: { $in: ids } });
  db.admin_users.deleteMany({ _id: { $in: ids } });
`;
let SESSION; // the admin session of the e2e owner, opened in beforeAll
const PASSWORD = 'e2e-password-123';
const account = (name, role) => ({ name, role, email: `${name.toLowerCase()}@${FAKE_EMAIL_DOMAIN}`, password: PASSWORD });
const STAFF = account('Staff', 'staff');
const VIEWER = account('Viewer', 'viewer');
const OWNER = account('Owner', 'owner');

let api;
let bookingId;

async function login(page, { email, password = PASSWORD }) {
  await page.goto('/login');
  await page.locator('#username').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
}

test.describe.configure({ mode: 'serial' });
test.describe('admin accounts and roles, end to end', () => {
  test.beforeAll(async () => {
    api = await createApi();
    SESSION = api.auth;
    await api.assertThrowawayDatabase();
    mongosh(PURGE_ACCOUNTS);
    for (const user of [OWNER, STAFF, VIEWER]) {
      const created = await api.ctx.post('/api/admin/users', { headers: SESSION, data: user });
      expect(created.status()).toBe(201);
    }
    const booking = await api.createBooking({
      client: { name: 'Cliente Roles', email: `roles@${FAKE_EMAIL_DOMAIN}`, phone: '3001234567' },
      date: nextWeekday(3),
      time: '13:00',
    });
    bookingId = booking._id ?? booking.id;
  });

  test.afterAll(async () => {
    mongosh(PURGE_ACCOUNTS);
    await api.cleanup();
    await api.dispose();
  });

  test('the owner logs in with email and password and sees the configuration and the users', async ({ page }) => {
    await login(page, OWNER);
    await expect(page).toHaveURL(/\/admin$/);
    // The session is a cookie: the key never reaches the browser storage.
    expect(await page.evaluate(() => sessionStorage.getItem('adminKey'))).toBeNull();
    await page.getByRole('link', { name: /Configuración/ }).click();
    await page.getByTestId('config-tab-users').click();
    await expect(page.getByText(STAFF.email)).toBeVisible();
    await expect(page.getByText(VIEWER.email)).toBeVisible();
  });

  // The role is chosen with the select of the design system (Preline), not with the select of the
  // browser: the list is drawn by the page, with the check on the chosen option.
  test('the owner changes a role with the select of the design system', async ({ page }) => {
    await login(page, OWNER);
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('link', { name: /Configuración/ }).click();
    await page.getByTestId('config-tab-users').click();

    const row = page.getByRole('row', { name: new RegExp(VIEWER.email) });
    await expect(row).toBeVisible();

    // The toggle of Preline is a button; the native <select> stays hidden behind it.
    await row.getByRole('button', { name: `Rol de ${VIEWER.email}` }).click();
    const list = page.getByRole('option', { name: 'Personal' });
    await expect(list).toBeVisible();
    await page.screenshot({ path: '/tmp/select-final.png' });
    // The list is not clipped by the table: it is fully inside the window.
    const box = await list.boundingBox();
    const viewport = page.viewportSize();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);

    await list.click();
    await expect.poll(async () => {
      const users = await (await api.ctx.get('/api/admin/users', { headers: SESSION })).json();
      return users.find((user) => user.email === VIEWER.email)?.role;
    }).toBe('staff');

    // The read-only role is only shown to an account that already has it: once changed, the select no
    // longer offers it.
    await row.getByRole('button', { name: `Rol de ${VIEWER.email}` }).click();
    await expect(page.getByRole('option', { name: 'Dueño' }).last()).toBeVisible();
    await expect(page.getByRole('option', { name: 'Solo lectura', exact: true }).filter({ visible: true })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Back to viewer through the API (the panel cannot give that role): the next tests count on it.
    const users = await (await api.ctx.get('/api/admin/users', { headers: SESSION })).json();
    const viewerId = users.find((user) => user.email === VIEWER.email).id;
    const restored = await api.ctx.patch(`/api/admin/users/${viewerId}/role`, { headers: SESSION, data: { role: 'viewer' } });
    expect(restored.ok()).toBe(true);
  });

  test('staff does not see the configuration and the backend refuses it', async ({ page }) => {
    await login(page, STAFF);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('link', { name: /Configuración/ })).toHaveCount(0);
    const response = await page.request.post(`${BACKEND_ORIGIN}/api/admin/services`, { data: {} });
    expect(response.status()).toBe(403);
  });

  test('a viewer reads the bookings but cannot delete or cancel them', async ({ page }) => {
    await login(page, VIEWER);
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('link', { name: /Reservas/ }).click();
    await expect(page.getByText('Cliente Roles')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Eliminar reserva' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cancelar reserva' })).toHaveCount(0);
    const denied = await page.request.delete(`${BACKEND_ORIGIN}/api/bookings/${bookingId}`);
    expect(denied.status()).toBe(403);
  });

  test('a wrong password and a deactivated account get the same generic error', async ({ page }) => {
    await login(page, { email: STAFF.email, password: 'wrong-password-1' });
    await expect(page.getByText(/Usuario o contraseña incorrectos/)).toBeVisible();

    const users = await (await api.ctx.get('/api/admin/users', { headers: SESSION })).json();
    const staff = users.find((user) => user.email === STAFF.email);
    expect((await api.ctx.post(`/api/admin/users/${staff.id}/deactivate`, { headers: SESSION })).status()).toBe(201);

    await login(page, STAFF);
    await expect(page.getByText(/Usuario o contraseña incorrectos/)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});
