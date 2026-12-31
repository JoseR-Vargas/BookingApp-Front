// SPEC 53: the admin edits the texts of the public home and puts the originals back. Local backend +
// throwaway Mongo; the branding document is reset after the run.
import { test, expect } from '../../fixtures/test.js';
import { AdminConfigPage } from '../../pages/admin/AdminConfigPage.js';
import { createApi } from '../../support/api.js';
import { BACKEND_ORIGIN } from '../../support/env.js';

const TITLE = '[TEST] Canchas Norte';
const SUBTITLE = '<script>window.injected = true</script> Canchas por hora';

let api;

test.describe.configure({ mode: 'serial' });

test.describe('texts of the home, end to end', () => {
  test.beforeAll(async () => {
    api = await createApi();
    await api.assertThrowawayDatabase();
    await api.resetBranding();
  });

  test.afterAll(async () => {
    await api.resetBranding();
    await api.dispose();
  });

  test('writing needs a session and respects the lengths', async ({ request }) => {
    const url = `${BACKEND_ORIGIN}/api/admin/branding/home-texts`;
    expect((await request.put(url, { data: {} })).status()).toBe(401);
    const tooLong = await request.put(url, { headers: api.auth, data: { heroTitle: 'x'.repeat(61) } });
    expect(tooLong.status()).toBe(400);
    expect((await tooLong.json()).message).toContain('Título');
  });

  test('the home shows what the admin wrote, as plain text, and the originals after restoring', async ({ context }) => {
    const admin = await AdminConfigPage.open(context);
    const { page } = admin;
    await admin.openTab('home');
    await page.getByLabel('Título', { exact: true }).fill(TITLE);
    await page.getByLabel('Bajada', { exact: true }).fill(SUBTITLE);
    await expect(page.getByTestId('home-preview')).toContainText(TITLE);
    await page.getByTestId('home-save').click();
    await expect(page.getByText('Portada guardada')).toBeVisible();

    await page.goto('/n/principal');
    await expect(page.locator('#hero-heading')).toHaveText(TITLE);
    await expect(page.locator('#inicio')).toContainText(SUBTITLE);
    expect(await page.evaluate(() => window.injected)).toBeUndefined();
    await expect(page.locator('#servicios-heading')).toHaveText('Profesionales a tu servicio');

    const again = await AdminConfigPage.open(context);
    await again.openTab('home');
    await expect(again.page.getByLabel('Título', { exact: true })).toHaveValue(TITLE);
    for (const label of ['Título', 'Bajada']) {
      await again.page.getByRole('button', { name: `Restaurar texto original: ${label}`, exact: true }).click();
    }
    await again.page.getByTestId('home-save').click();
    await expect(again.page.getByText('Portada guardada')).toBeVisible();
    expect((await api.branding()).homeTexts).toEqual({});

    await again.page.goto('/n/principal');
    await expect(again.page.locator('#hero-heading')).toContainText('prioridad');
    await expect(again.page.locator('#inicio')).toContainText('Profesionales certificados y atención personalizada.');
  });
});
