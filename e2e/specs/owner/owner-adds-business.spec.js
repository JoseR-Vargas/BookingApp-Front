// SPEC 51: the owner of the platform adds a business from its dashboard; the admin accepts the
// invitation, creates the password and enters the panel with the 21 days of the trial Pro. The suite
// has no mailbox: the real token only travels in the email, so the test swaps the stored hash of the
// pending invitation for the hash of a token it knows (the same SHA-256 the backend stores).
// SPEC 60: the business is of Argentina, although the public sign-up only accepts Uruguay here.
import { createHash, randomBytes } from 'node:crypto';
import { test, expect } from '../../fixtures/test.js';
import { mongosh } from '../../support/mongo.js';
import { createOwnerAccount, removeOwnerAccount } from '../../support/owner.js';
import { BACKEND_ORIGIN, FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const OWNER_EMAIL = `owner-alta@${FAKE_EMAIL_DOMAIN}`;
const OWNER_PASSWORD = 'e2e-owner-password-1';
const SLUG = 'invitado-e2e';
const ADMIN_EMAIL = `admin-invitado@${FAKE_EMAIL_DOMAIN}`;
const ADMIN_PASSWORD = 'e2e-admin-password-1';
const BAD_LINK = 'El enlace no es válido o ya venció. Pide uno nuevo al administrador de BookingApp.';
const TOKEN = randomBytes(32).toString('base64url');

function purgeBusiness() {
  const found = mongosh(`const t = db.tenants.findOne({ slug: '${SLUG}' }); print(t ? t._id.toHexString() : '')`);
  if (!found) return;
  for (const c of ['branding', 'business_settings', 'locations', 'professionals', 'services', 'bookings', 'admin_users', 'admin_sessions', 'subscriptions', 'admin_invitations']) {
    mongosh(`db.${c}.deleteMany({ tenantId: { $in: [ObjectId('${found}'), '${found}'] } })`);
  }
  mongosh(`db.tenants.deleteMany({ slug: '${SLUG}' })`);
  mongosh(`db.trial_emails.deleteMany({ email: '${ADMIN_EMAIL}' })`);
}

const storedCountry = () => mongosh(`print(db.tenants.findOne({ slug: '${SLUG}' }).country)`);

/** Gives the live invitation of the business the hash of TOKEN; prints how many it changed. */
function knownTokenForPendingInvitation() {
  const hash = createHash('sha256').update(TOKEN).digest('hex');
  return mongosh(`
    const t = db.tenants.findOne({ slug: '${SLUG}' });
    const [live] = db.admin_invitations
      .find({ tenantId: { $in: [t._id, t._id.toHexString()] }, usedAt: null, revokedAt: null })
      .sort({ createdAt: -1 }).limit(1).toArray();
    print(live ? db.admin_invitations.updateOne({ _id: live._id }, { $set: { tokenHash: '${hash}' } }).modifiedCount : 0);
  `);
}

test.describe.configure({ mode: 'serial' });
test.describe('the owner adds a business and its admin accepts the invitation (spec 51)', () => {
  test.beforeAll(async () => {
    purgeBusiness();
    await createOwnerAccount(OWNER_EMAIL, OWNER_PASSWORD);
  });
  test.afterAll(() => {
    purgeBusiness();
    removeOwnerAccount(OWNER_EMAIL);
  });

  test('without the owner session the creation answers 401', async ({ request }) => {
    const answer = await request.post(`${BACKEND_ORIGIN}/api/platform/tenants`, {
      data: { businessName: '[TEST] Sin dueño', slug: 'sin-dueno-e2e', adminName: 'X', email: `x@${FAKE_EMAIL_DOMAIN}` },
    });
    expect(answer.status()).toBe(401);
  });

  test('the owner adds the business and sees its invitation pending, which it can resend', async ({ page }) => {
    await page.goto('/owner');
    await page.getByLabel('Correo').fill(OWNER_EMAIL);
    await page.getByLabel('Contraseña').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/owner\/negocios$/);

    await page.getByRole('button', { name: 'Agregar negocio' }).click();
    const form = page.getByRole('form', { name: 'Agregar negocio' });
    await form.getByLabel('Nombre del negocio').fill('[TEST] Invitado E2E');
    await form.getByLabel('Dirección del negocio').fill(SLUG);
    await form.getByLabel('Nombre del admin').fill('Inés');
    await form.getByLabel('Correo del admin').fill(ADMIN_EMAIL);
    await form.getByRole('button', { name: 'País' }).click();
    await page.getByRole('option', { name: 'Argentina' }).click();
    await form.getByRole('button', { name: 'Crear negocio' }).click();

    await expect(page.getByTestId(`platform-tenant-${SLUG}`)).toBeVisible();
    await page.getByTestId(`platform-detail-${SLUG}`).click();
    const detail = page.getByTestId('platform-detail');
    await expect(detail).toContainText('Invitación pendiente (vence el');
    await detail.getByRole('button', { name: 'Reenviar invitación' }).click();
    await expect(page.getByText('Invitación reenviada')).toBeVisible();
    expect(storedCountry()).toBe('AR');
  });

  test('the public sign-up does not accept Argentina (spec 60)', async ({ request }) => {
    expect(await (await request.get(`${BACKEND_ORIGIN}/api/signup/countries`)).json()).toEqual({ countries: ['UY'] });
    const answer = await request.post(`${BACKEND_ORIGIN}/api/signup`, {
      data: { businessName: '[TEST] AR', slug: 'ar-e2e', adminName: 'X', email: `ar@${FAKE_EMAIL_DOMAIN}`, password: ADMIN_PASSWORD, country: 'AR' },
    });
    expect(answer.status()).toBe(400);
    expect((await answer.json()).message).toBe('El país no está disponible.');
  });

  test('before the invitation is accepted the business is closed to the public', async ({ request }) => {
    const catalog = await request.get(`${BACKEND_ORIGIN}/api/catalog`, { headers: { 'X-Tenant': SLUG } });
    expect(catalog.status()).toBe(404);
  });

  test('an unknown token is refused with the message of the invitation', async ({ page }) => {
    await page.goto(`/n/${SLUG}/activar?token=${'A'.repeat(43)}`);
    await page.getByLabel('Contraseña', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByLabel('Repite la contraseña').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Crear contraseña' }).click();
    await expect(page.getByText(BAD_LINK)).toBeVisible();
  });

  test('the admin creates the password, logs in and finds the trial Pro of 21 days', async ({ page }) => {
    expect(knownTokenForPendingInvitation()).toBe('1');

    await page.goto(`/n/${SLUG}/activar?token=${TOKEN}`);
    await page.getByLabel('Contraseña', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByLabel('Repite la contraseña').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Crear contraseña' }).click();
    await expect(page.getByText('Listo. Ya puedes entrar a tu negocio.')).toBeVisible();

    await page.getByRole('button', { name: 'Ir a iniciar sesión' }).click();
    await page.waitForURL(`**/n/${SLUG}/login`);
    await page.locator('#username').fill(ADMIN_EMAIL);
    await page.getByLabel(/contraseña/i).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /Iniciar Sesión/ }).click();
    await page.waitForURL(`**/n/${SLUG}/admin`);
    await expect(page.getByTestId('trial-banner')).toContainText('te quedan 21 días.');
  });

  test('the booking form shows the phone example of the country (spec 60)', async ({ page }) => {
    await page.goto(`/n/${SLUG}`);
    await page.getByRole('button', { name: /reservar/i }).first().click();
    await expect(page.locator('input[name="phone"]')).toHaveAttribute('placeholder', /^\+54 /);
  });

  test('the owner corrects the country until the business has a booking (spec 60)', async ({ page }) => {
    await page.goto('/owner');
    await page.getByLabel('Correo').fill(OWNER_EMAIL);
    await page.getByLabel('Contraseña').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByTestId(`platform-detail-${SLUG}`).click();
    const detail = page.getByTestId('platform-detail');
    const change = async (name) => {
      await detail.getByRole('button', { name: 'País del negocio' }).click();
      await detail.getByRole('option', { name }).click();
      await detail.getByRole('button', { name: 'Cambiar país' }).click();
    };

    await change('Uruguay');
    await expect(page.getByText('País cambiado')).toBeVisible();
    expect(storedCountry()).toBe('UY');

    mongosh(`db.bookings.insertOne({ tenantId: db.tenants.findOne({ slug: '${SLUG}' })._id, status: 'cancelled', date: '2026-01-01' })`);
    await change('Argentina');
    await expect(page.getByText('No se puede cambiar el país: el negocio ya tiene reservas.')).toBeVisible();
    expect(storedCountry()).toBe('UY');
  });

  test('the token already used is refused', async ({ page }) => {
    await page.goto(`/n/${SLUG}/activar?token=${TOKEN}`);
    await page.getByLabel('Contraseña', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByLabel('Repite la contraseña').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Crear contraseña' }).click();
    await expect(page.getByText(BAD_LINK)).toBeVisible();
  });
});
