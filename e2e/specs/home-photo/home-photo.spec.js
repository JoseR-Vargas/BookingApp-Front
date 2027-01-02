// SPEC 61: the admin puts a photo behind the header of the public home, tunes it and removes it. Local
// backend + throwaway Mongo; the branding document is reset after the run.
import { test, expect } from '../../fixtures/test.js';
import { AdminConfigPage } from '../../pages/admin/AdminConfigPage.js';
import { createApi } from '../../support/api.js';
import { BACKEND_ORIGIN } from '../../support/env.js';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const ADMIN_URL = `${BACKEND_ORIGIN}/api/admin/branding/hero-image`;
const PUBLIC_URL = `${BACKEND_ORIGIN}/api/branding/hero-image`;

/** A JPEG drawn by the browser: a colorful scene with a bright circle at 20 % / 40 %. */
async function makePhoto(page, width, height) {
  const base64 = await page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    for (let i = 0; i < 3000; i += 1) {
      context.fillStyle = `hsl(${(i * 47) % 360} 70% ${20 + ((i * 13) % 50)}%)`;
      context.fillRect((i * 7919) % w, (i * 104729) % h, w / 12, h / 12);
    }
    context.fillStyle = '#ffe600';
    context.beginPath();
    context.arc(w * 0.2, h * 0.4, h * 0.12, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, [width, height]);
  return Buffer.from(base64, 'base64');
}

/** The same JPEG with the EXIF mark of a phone held upright (orientation 6: turn it 90 degrees). */
function turnedByExif(jpeg) {
  const exif = Buffer.from([
    0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
    0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  return Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]);
}

const jpegFile = (buffer) => ({ name: 'local.jpg', mimeType: 'image/jpeg', buffer });
const heroPhoto = (page) => page.locator('#inicio img');

let api;

test.describe.configure({ mode: 'serial' });

test.describe('photo of the header, end to end', () => {
  test.beforeAll(async () => {
    api = await createApi();
    await api.assertThrowawayDatabase();
    await api.resetBranding();
  });

  test.afterAll(async () => {
    await api.resetBranding();
    await api.dispose();
  });

  test('writing needs a session, and there is no photo to begin with', async ({ request }) => {
    expect((await request.put(ADMIN_URL, { data: {} })).status()).toBe(401);
    expect((await request.delete(ADMIN_URL)).status()).toBe(401);
    expect((await request.get(PUBLIC_URL)).status()).toBe(404);
    expect((await api.branding()).heroImage).toBeNull();
  });

  test('the admin publishes a photo, tunes it and removes it', async ({ context, request }) => {
    const admin = await AdminConfigPage.open(context);
    const { page } = admin;
    await admin.openTab('home');

    await page.getByTestId('hero-photo').setInputFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
    await expect(page.getByTestId('hero-photo-error')).toHaveText('La foto debe ser PNG, JPG o WebP de hasta 10 MB.');

    await page.getByTestId('hero-photo').setInputFiles(jpegFile(await makePhoto(page, 4000, 3000)));
    await expect(page.getByTestId('hero-preview')).toBeVisible();
    await expect(page.getByTestId('hero-photo-error')).toHaveCount(0);
    await page.getByLabel('Horizontal').fill('21');
    await page.getByLabel('Horizontal').press('ArrowLeft');
    await page.getByLabel('Vertical').fill('40');
    await page.getByLabel('Intensa').check();
    expect((await api.branding()).heroImage).toBeNull();

    await page.getByTestId('home-save').click();
    await expect(page.getByText('Portada guardada')).toBeVisible();
    const { heroImage } = await api.branding();
    expect(heroImage).toMatchObject({ focus: { x: 20, y: 40 }, intensity: 'strong' });

    const file = await request.get(`${BACKEND_ORIGIN}${heroImage.url}`);
    expect(file.headers()['content-type']).toBe('image/jpeg');
    expect((await file.body()).length).toBeLessThanOrEqual(200 * 1024);

    for (const size of [PHONE, DESKTOP, { width: 320, height: 568 }]) {
      const visit = await context.newPage();
      await visit.setViewportSize(size);
      await visit.goto('/n/principal');
      await expect(heroPhoto(visit)).toHaveCSS('opacity', '0.4');
      await expect(heroPhoto(visit)).toHaveCSS('object-position', '20% 40%');
      const shape = await heroPhoto(visit).evaluate((img) => ({
        long: Math.max(img.naturalWidth, img.naturalHeight),
        ratio: img.naturalWidth / img.naturalHeight,
        covers: img.clientWidth === img.closest('section').clientWidth && img.clientHeight === img.closest('section').clientHeight,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      }));
      expect(shape.long).toBeLessThanOrEqual(1600);
      expect(shape.ratio).toBeCloseTo(4 / 3, 2);
      expect(shape.covers).toBe(true);
      expect(shape.overflow).toBeLessThanOrEqual(0);
      await test.info().attach(`home-${size.width}`, { body: await visit.screenshot(), contentType: 'image/png' });
      await visit.close();
    }

    // Only the intensity changes: the file, and so its URL, stays.
    await page.getByLabel('Suave').check();
    await page.getByTestId('home-save').click();
    await expect.poll(async () => (await api.branding()).heroImage).toEqual({ ...heroImage, intensity: 'soft' });

    await page.getByRole('button', { name: 'Quitar foto' }).click();
    await page.getByTestId('home-save').click();
    await expect.poll(async () => (await api.branding()).heroImage).toBeNull();
    expect((await request.get(PUBLIC_URL)).status()).toBe(404);
    await page.goto('/n/principal');
    await expect(page.locator('#hero-heading')).toContainText('prioridad');
    await expect(heroPhoto(page)).toHaveCount(0);
  });

  test('a small photo taken upright warns, is not enlarged and shows upright', async ({ context }) => {
    const admin = await AdminConfigPage.open(context);
    const { page } = admin;
    await admin.openTab('home');
    await page.getByTestId('hero-photo').setInputFiles(jpegFile(turnedByExif(await makePhoto(page, 600, 400))));
    await expect(page.getByText(/La foto es chica y puede verse borrosa/)).toBeVisible();
    await page.getByTestId('home-save').click();
    await expect(page.getByText('Portada guardada')).toBeVisible();

    await page.goto('/n/principal');
    await expect(heroPhoto(page)).toHaveCSS('opacity', '0.25');
    expect(await heroPhoto(page).evaluate((img) => [img.naturalWidth, img.naturalHeight])).toEqual([400, 600]);
  });

  test('when the photo cannot load, the header reads and the booking opens', async ({ page }) => {
    await page.route('**/api/branding/hero-image*', (route) => route.abort());
    await page.goto('/n/principal');
    await expect(heroPhoto(page)).toHaveCSS('opacity', '0');
    await page.locator('#inicio').getByRole('button', { name: 'Reservar Cita' }).click();
    await expect(page.getByRole('dialog').getByRole('heading').first()).toBeVisible();
  });
});
