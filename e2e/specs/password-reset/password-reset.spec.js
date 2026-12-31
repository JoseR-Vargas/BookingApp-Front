// SPEC 42 end to end: the "forgot password" door and the booking caps, through the real stack.
// The full reset (the link of the mail) is covered by the backend HTTP tests: this suite has no mailbox.
import { test, expect } from '../../fixtures/test.js';
import { BookingModal } from '../../pages/booking/BookingModal.js';
import { createApi } from '../../support/api.js';
import { nextWeekday } from '../../support/dates.js';
import { BACKEND_ORIGIN, DEFAULT_BUSINESS_SLUG, E2E_OWNERS, FAKE_EMAIL_DOMAIN } from '../../support/env.js';

const FORGOT_MESSAGE = 'Si el email tiene una cuenta, te enviamos un enlace para cambiar la contraseña.';
const BAD_LINK_MESSAGE = 'El enlace no es válido o ya venció. Pedí uno nuevo.';
const RUN = Date.now().toString(36);
const UNKNOWN_EMAIL = `e2e-nobody-${RUN}@${FAKE_EMAIL_DOMAIN}`;
const SERVICE_ID = 'consulta-inicial';
const PROFESSIONAL_ID = 'alex-garcia';
const DAY = nextWeekday(3); // a Wednesday ahead

test.describe('password reset and input caps (spec 42)', () => {
  test('the login leads to the recover page, which answers the same for an account and for anyone else', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
    await expect(page).toHaveURL(/\/recuperar$/);
    // The address changes before the page does, and the login has an "Email" too.
    await expect(page.getByRole('button', { name: 'Enviar enlace' })).toBeVisible();

    await page.getByLabel('Email').fill(E2E_OWNERS[DEFAULT_BUSINESS_SLUG].email);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByText(FORGOT_MESSAGE)).toBeVisible();

    await page.goto('/recuperar');
    await page.getByLabel('Email').fill(UNKNOWN_EMAIL);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByText(FORGOT_MESSAGE)).toBeVisible();
  });

  test('an invalid link is refused and offers a new one', async ({ page }) => {
    await page.goto(`/restablecer?token=${'A'.repeat(43)}`);
    await page.getByLabel('Contraseña nueva').fill('una-clave-nueva-larga');
    await page.getByLabel('Repetí la contraseña').fill('una-clave-nueva-larga');
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
    await expect(page.getByText(BAD_LINK_MESSAGE)).toBeVisible();
    await page.getByRole('link', { name: 'Pedir un enlace nuevo' }).click();
    await expect(page).toHaveURL(/\/recuperar$/);
  });

  test('the booking form never lets a customer type more than 500 characters of notes', async ({ page }) => {
    const booking = new BookingModal(page);
    await booking.open();
    await booking.chooseService(SERVICE_ID);
    await booking.professionalCard(PROFESSIONAL_ID).click();
    await booking.setDate(DAY);
    const [firstSlot] = await booking.slots();
    await booking.pickTime(firstSlot);
    await booking.next();
    const notes = booking.dialog.locator('[name="notes"]');
    await notes.fill('n'.repeat(501));
    await expect(notes).toHaveValue('n'.repeat(500));
  });

  test('the backend refuses notes over 500 characters and operator objects with the validation 400', async () => {
    const api = await createApi();
    try {
      const client = { name: `E2E Caps ${RUN}`, email: `e2e-caps-${RUN}@${FAKE_EMAIL_DOMAIN}`, phone: '+59800000000' };
      const base = {
        client,
        date: DAY,
        time: '17:00',
        services: [{ id: SERVICE_ID }],
        professional: { id: PROFESSIONAL_ID, name: 'ignored' },
      };
      const tooLong = await api.ctx.post(`${BACKEND_ORIGIN}/api/bookings`, { data: { ...base, notes: 'n'.repeat(501) } });
      expect(tooLong.status()).toBe(400);
      expect(await tooLong.json()).toMatchObject({ statusCode: 400, message: 'Datos inválidos.', fields: expect.arrayContaining(['notes']) });

      const operator = await api.ctx.post(`${BACKEND_ORIGIN}/api/admin/session`, { data: { email: { $gt: '' }, password: { $gt: '' } } });
      expect(operator.status()).toBe(400);
      expect(await operator.json()).toMatchObject({ message: 'Datos inválidos.' });
    } finally {
      await api.dispose();
    }
  });
});
