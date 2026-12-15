// SPEC 27: the owner of the platform has a dashboard of its own, apart from the panel of any
// business, and only its account opens it. The root of the domain is the site of the product.
import { test, expect } from '../../fixtures/test.js';
import { mongosh } from '../../support/mongo.js';
import { createOwnerAccount, removeOwnerAccount } from '../../support/owner.js';
import { BACKEND_ORIGIN, FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const EMAIL = `owner@${FAKE_EMAIL_DOMAIN}`;
const PASSWORD = 'e2e-owner-password-1';
const SLUG = 'dueno-e2e';

function purgeBusiness() {
  const found = mongosh(`const t = db.tenants.findOne({ slug: '${SLUG}' }); print(t ? t._id.toHexString() : '')`);
  if (!found) return;
  for (const c of ['branding', 'business_settings', 'locations', 'professionals', 'services', 'bookings', 'admin_users', 'admin_sessions', 'subscriptions']) {
    mongosh(`db.${c}.deleteMany({ tenantId: ObjectId('${found}') })`);
  }
  mongosh(`db.tenants.deleteMany({ slug: '${SLUG}' })`);
}

test.describe.configure({ mode: 'serial' });
test.describe('the dashboard of the owner, end to end', () => {
  test.beforeAll(async () => {
    purgeBusiness();
    await createOwnerAccount(EMAIL, PASSWORD);
  });
  test.afterAll(() => {
    purgeBusiness();
    removeOwnerAccount(EMAIL);
  });

  test('the root of the site is the site of the product, and the default business answers under /n/principal', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Planes' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Probar 21 días gratis', exact: true }).first()).toBeVisible();
    // /saas is gone: it sends to the root.
    await page.goto('/saas');
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/n/principal');
    await expect(page.locator('#hero-heading')).toBeVisible();
  });

  test('the platform routes answer 401 to the cookie of a business, and 200 to the cookie of the owner', async ({ request }) => {
    const signup = await request.post(`${BACKEND_ORIGIN}/api/signup`, {
      data: { businessName: '[TEST] Dueño E2E', adminName: 'Ana', email: `ana@${FAKE_EMAIL_DOMAIN}`, password: 'e2e-password-123', slug: SLUG },
    });
    expect(signup.status()).toBe(201);
    // The signup left the session cookie of the business in this context.
    expect((await request.get(`${BACKEND_ORIGIN}/api/platform/tenants`)).status()).toBe(401);
    expect((await request.get(`${BACKEND_ORIGIN}/api/owner/session`)).status()).toBe(401);

    const wrong = await request.post(`${BACKEND_ORIGIN}/api/owner/session`, { data: { email: EMAIL, password: 'not-the-password-1' } });
    expect(wrong.status()).toBe(401);
    const ok = await request.post(`${BACKEND_ORIGIN}/api/owner/session`, { data: { email: EMAIL, password: PASSWORD } });
    expect(ok.status()).toBe(200);
    expect(ok.headers()['set-cookie']).toMatch(/owner_session=.*HttpOnly/);
    expect(ok.headers()['set-cookie']).toMatch(/SameSite=Lax/);
    // Now the owner cookie opens the platform, with no key.
    expect((await request.get(`${BACKEND_ORIGIN}/api/platform/tenants`)).status()).toBe(200);
  });

  test('the owner logs in the dashboard, sees the businesses and logs out', async ({ page }) => {
    await page.goto('/owner/negocios');
    // No session: the login of the owner.
    await expect(page).toHaveURL(/\/owner$/);

    await page.getByLabel('Correo').fill(EMAIL);
    await page.getByLabel('Contraseña').fill('not-the-password-1');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByText('Correo o contraseña incorrectos')).toBeVisible();

    await page.getByLabel('Contraseña').fill(PASSWORD);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/owner\/negocios$/);
    await expect(page.getByRole('heading', { name: 'Negocios de la plataforma' })).toBeVisible();
    await expect(page.getByTestId(`platform-tenant-${SLUG}`)).toBeVisible();
    await expect(page.getByTestId('owner-email')).toHaveText(EMAIL);

    // The session survives a reload (the cookie), and logout closes it.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Negocios de la plataforma' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/owner$/);
    await page.goto('/owner/negocios');
    await expect(page).toHaveURL(/\/owner$/);
  });

  test('the panel of a business has no section of businesses', async ({ page }) => {
    await page.goto(`/n/${SLUG}/login`);
    await page.locator('#username').fill(`ana@${FAKE_EMAIL_DOMAIN}`);
    await page.getByLabel(/contraseña/i).fill('e2e-password-123');
    await page.getByRole('button', { name: /Iniciar Sesión/ }).click();
    await page.waitForURL(`**/n/${SLUG}/admin`);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Negocios', { exact: true })).toHaveCount(0);
    await page.goto(`/n/${SLUG}/admin/negocios`);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });
});
