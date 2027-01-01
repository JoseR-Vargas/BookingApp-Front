// The calendar and the hour list share the same space: opening one closes the other.
// Local backend + throwaway Mongo; fake data only (see e2e/support/env.js).
import { test, expect } from '../../fixtures/test.js';
import { BookingModal } from '../../pages/booking/BookingModal.js';
import { nextWeekday } from '../../support/dates.js';

test.use({ viewport: { width: 390, height: 844 } });

test('on a phone, the hour list and the calendar are never open together', async ({ page }) => {
  const modal = new BookingModal(page);
  await modal.open();
  await modal.chooseService('servicio-basico');

  const date = modal.dialog.locator('input[aria-label="Fecha de la cita"]');
  const hour = modal.dialog.getByRole('button', { name: 'Hora de la cita' });
  const list = modal.dialog.locator('[data-hs-select-dropdown]');
  const calendar = page.locator('.vc:not([data-vc-calendar-hidden])');

  // No date yet: there are no hours, so the list shows nothing at all.
  await hour.click();
  await expect(hour).toHaveAttribute('aria-expanded', 'true');
  await expect(list).toBeHidden();
  await date.click();
  await expect(calendar).toBeVisible();
  await expect(hour).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Escape');

  await modal.setDate(nextWeekday(3, 1));
  await modal.professionalCard('alex-garcia').click();
  await modal.slots();
  await hour.click();
  await expect(list).toBeVisible();
  await date.click();
  await expect(calendar).toBeVisible();
  await expect(list).toBeHidden();

  // And the other way round: the calendar leaves when the person touches anything else.
  await modal.dialog.getByText('Selecciona cuándo quieres tu cita').click();
  await expect(calendar).toBeHidden();
  await modal.pickTime('10:00');
  await expect(hour).toContainText('10:00');
});
