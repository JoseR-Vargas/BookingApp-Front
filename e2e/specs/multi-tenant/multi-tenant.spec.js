// SPEC 19: two businesses behind one front. A business lives under /n/<slug>, every request names it in
// X-Tenant, its admin session is its own, and its data never shows in the default business.
import { test, expect } from '../../fixtures/test.js';
import { adminHeaders, createApi } from '../../support/api.js';
import { createBusinessOwner } from '../../support/adminAccount.js';
import { mongosh } from '../../support/mongo.js';
import { APP_BACKEND_URL, BACKEND_ORIGIN, E2E_OWNERS, FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const SLUG = 'norte-e2e';
const NAME = '[TEST] Barbería Norte';
const OWNER = E2E_OWNERS[SLUG];
let HEADERS; // the account session of the owner of the business, with its X-Tenant (opened in beforeAll)

let api;
let defaultBranding;

test.describe.configure({ mode: 'serial' });
test.describe('two businesses, end to end', () => {
  test.beforeAll(async () => {
    api = await createApi();
    await api.assertThrowawayDatabase();
    defaultBranding = await api.branding();
    mongosh(`db.tenants.deleteMany({ slug: '${SLUG}' }); db.tenants.insertOne({ slug: '${SLUG}', name: 'Norte', status: 'active', isDefault: false, createdAt: new Date() })`);
    // The admin routes only take an account session (spec 41): the business gets its owner.
    createBusinessOwner({ slug: SLUG, ...OWNER });
    HEADERS = await adminHeaders({ slug: SLUG });
  });

  test.afterAll(async () => {
    const id = mongosh(`print(db.tenants.findOne({ slug: '${SLUG}' })._id.toHexString())`);
    for (const collection of ['branding', 'business_settings', 'locations', 'professionals', 'services', 'bookings', 'admin_users', 'admin_sessions']) {
      mongosh(`db.${collection}.deleteMany({ tenantId: ObjectId('${id}') })`);
    }
    mongosh(`db.tenants.deleteMany({ slug: '${SLUG}' })`);
    await api.dispose();
  });

  test('the branding of a business never shows in the default one', async ({ request }) => {
    const saved = await request.put(`${BACKEND_ORIGIN}/api/admin/branding`, {
      headers: HEADERS,
      data: { businessName: NAME, colors: defaultBranding.colors },
    });
    expect(saved.status()).toBe(200);

    const north = await request.get(`${BACKEND_ORIGIN}/api/branding`, { headers: { 'X-Tenant': SLUG } });
    expect((await north.json()).businessName).toBe(NAME);
    expect((await api.branding()).businessName).toBe(defaultBranding.businessName);
  });

  test('an unknown or suspended business answers the right status', async ({ request }) => {
    expect((await request.get(`${BACKEND_ORIGIN}/api/catalog`, { headers: { 'X-Tenant': 'no-existe' } })).status()).toBe(404);
    mongosh(`db.tenants.updateOne({ slug: '${SLUG}' }, { $set: { status: 'suspended' } })`);
    // The slug is cached for a minute: a fresh slug proves the 403 without waiting for it.
    mongosh(`db.tenants.insertOne({ slug: 'pausado-e2e', name: 'P', status: 'suspended', isDefault: false, createdAt: new Date() })`);
    const suspended = await request.get(`${BACKEND_ORIGIN}/api/catalog`, { headers: { 'X-Tenant': 'pausado-e2e' } });
    expect(suspended.status()).toBe(403);
    mongosh(`db.tenants.deleteMany({ slug: 'pausado-e2e' }); db.tenants.updateOne({ slug: '${SLUG}' }, { $set: { status: 'active' } })`);
  });

  test('the front names the business in every request, and the default business sends nothing', async ({ page }) => {
    const tenants = [];
    page.on('request', (request) => {
      if ((request.url().startsWith(APP_BACKEND_URL) || request.url().startsWith(BACKEND_ORIGIN)) && request.url().includes('/api/')) {
        tenants.push(request.headers()['x-tenant'] ?? null);
      }
    });

    await page.goto(`/n/${SLUG}`);
    await expect.poll(() => tenants.length).toBeGreaterThan(0);
    expect(new Set(tenants)).toEqual(new Set([SLUG]));

    tenants.length = 0;
    // The plain routes still belong to the default business (the root is the site of the product).
    await page.goto('/disponibilidad');
    await expect.poll(() => tenants.length).toBeGreaterThan(0);
    expect(new Set(tenants)).toEqual(new Set([null]));
  });

  test('the admin of a business logs in under its own route and keeps its session apart', async ({ page }) => {
    await page.goto(`/n/${SLUG}/login`);
    await page.locator('#username').fill(OWNER.email);
    await page.getByLabel(/contraseña/i).fill(OWNER.password);
    await page.getByRole('button', { name: /Iniciar Sesión/ }).click();
    await page.waitForURL(`**/n/${SLUG}/admin`);

    const keys = await page.evaluate(() => Object.keys(sessionStorage));
    expect(keys).toContain(`isAdmin:${SLUG}`);
    expect(keys).not.toContain('isAdmin');
    // The session is an HttpOnly cookie: no credential reaches the browser storage (spec 41).
    expect(keys.filter((key) => key.startsWith('adminKey'))).toEqual([]);

    // The default business has no session in this browser tab: its panel sends the visitor to its login.
    await page.goto('/admin');
    await page.waitForURL('**/login');
    expect(new URL(page.url()).pathname).toBe('/login');
  });

  test('an unknown business shows a notice with a link to the front page', async ({ page }) => {
    await page.goto('/n/no-existe');
    await expect(page.getByText('No encontramos este negocio. Revisa el enlace.')).toBeVisible();
    await page.getByRole('link', { name: 'Ir a la portada' }).click();
    await page.waitForURL((url) => url.pathname === '/');
  });

  // An <img> tag cannot send the X-Tenant header, so the photo of a professional of a business that is
  // not the default one has to name its business in its URL, or the browser asks the default business
  // for it and gets a 404.
  test('the photo of a professional of a business renders in its panel', async ({ page }) => {
    const slug = 'foto-e2e';
    const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLzcwAAAABJRU5ErkJggg==';
    const found = mongosh(`const t = db.tenants.findOne({ slug: '${slug}' }); print(t ? t._id.toHexString() : '')`);
    if (found) {
      for (const c of ['branding', 'business_settings', 'locations', 'professionals', 'services', 'bookings', 'admin_users', 'admin_sessions', 'subscriptions']) {
        mongosh(`db.${c}.deleteMany({ tenantId: ObjectId('${found}') })`);
      }
      mongosh(`db.tenants.deleteMany({ slug: '${slug}' })`);
    }

    // `page.request` shares the cookies of the page: the session of the signup is the one of the panel.
    const created = await page.request.post(`${BACKEND_ORIGIN}/api/signup`, {
      data: { businessName: '[TEST] Foto E2E', adminName: 'Ana', email: `foto@${FAKE_EMAIL_DOMAIN}`, password: 'e2e-password-123', slug },
    });
    expect(created.status()).toBe(201);
    const professional = JSON.parse(await (await page.request.post(`${BACKEND_ORIGIN}/api/admin/professionals`, {
      headers: { 'X-Tenant': slug }, data: { name: 'Pro Foto', specialty: 'Barber', experience: '3 años' },
    })).text());
    const uploaded = await page.request.put(`${BACKEND_ORIGIN}/api/admin/professionals/${professional.id}/photo`, {
      headers: { 'X-Tenant': slug }, data: { dataUrl: PNG_DATA_URL },
    });
    expect(uploaded.status()).toBe(200);

    // The photo is asked the way an <img> asks it: no header, only the URL.
    const requested = [];
    page.on('response', (response) => {
      if (response.url().includes('/photo')) requested.push({ url: response.url(), status: response.status() });
    });

    await page.goto(`/n/${slug}/login`);
    await page.locator('#username').fill(`foto@${FAKE_EMAIL_DOMAIN}`);
    await page.locator('#password').fill('e2e-password-123');
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
    await page.waitForURL(`**/n/${slug}/admin`);
    await page.getByRole('link', { name: /Configuración/ }).click();

    await expect.poll(() => requested.length, { timeout: 15_000 }).toBeGreaterThan(0);
    expect(requested.every((one) => one.url.includes(`tenant=${slug}`))).toBe(true);
    expect(requested.every((one) => one.status === 200)).toBe(true);

    // And the browser really drew it: the image has a size.
    const drawn = await page.locator('img[src*="/photo"]').first().evaluate((img) => img.complete && img.naturalWidth > 0);
    expect(drawn).toBe(true);

    const id = mongosh(`print(db.tenants.findOne({ slug: '${slug}' })._id.toHexString())`);
    for (const c of ['branding', 'business_settings', 'locations', 'professionals', 'services', 'bookings', 'admin_users', 'admin_sessions', 'subscriptions']) {
      mongosh(`db.${c}.deleteMany({ tenantId: ObjectId('${id}') })`);
    }
    mongosh(`db.tenants.deleteMany({ slug: '${slug}' })`);
  });
});
