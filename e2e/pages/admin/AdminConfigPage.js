import { expect } from '@playwright/test';
import { DEFAULT_BUSINESS_SLUG, E2E_OWNERS } from '../../support/env.js';

/** The admin panel: "Configuración" (professionals / services / schedule) and the bookings list. */
export class AdminConfigPage {
  constructor(page) {
    this.page = page;
  }

  /**
   * Logs in through the login form as the e2e owner of the default business (an account session, spec 41)
   * and waits for the panel.
   */
  static async login(page, { email, password } = E2E_OWNERS[DEFAULT_BUSINESS_SLUG]) {
    await page.goto('/login');
    await page.locator('#username').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
    await expect(page).toHaveURL(/\/admin$/);
  }

  /** Opens /admin in a new tab, logged in as the e2e owner of the default business. */
  static async open(context) {
    const page = await context.newPage();
    await AdminConfigPage.login(page);
    return new AdminConfigPage(page);
  }

  async openTab(tab) {
    await this.page.getByRole('link', { name: 'Configuración' }).click();
    await this.page.getByTestId(`config-tab-${tab}`).click();
  }

  /** Marks or unmarks one half hour of a day in "Horarios" (`dayId`: 0 = Sunday). */
  async toggleBlock(dayId, time) {
    await this.block(dayId, time).click();
  }

  /** The visible chip of a half hour; its checkbox is visually hidden. */
  block(dayId, time) {
    return this.page.getByTestId(`schedule-grid-${dayId}`).getByText(time, { exact: true });
  }

  async openBookings() {
    await this.page.getByRole('link', { name: 'Reservas' }).click();
  }

  row(kind, text) {
    return this.page.getByTestId(new RegExp(`^${kind}-row-`)).filter({ hasText: text });
  }

  async createProfessional({ name, specialty, experience }) {
    await this.page.getByRole('button', { name: 'Nuevo profesional' }).click();
    await this.page.getByTestId('professional-name-input').fill(name);
    await this.page.getByTestId('professional-specialty-input').fill(specialty);
    await this.page.getByTestId('professional-experience-input').fill(experience);
    await this.page.getByTestId('professional-save').click();
    await expect(this.row('professional', name)).toBeVisible();
  }

  /** With `minHours` and `maxHours` the service is charged by the hour (SPEC 56). */
  async createService({ name, description, price, duration, minHours, maxHours, professionalIds }) {
    await this.page.getByRole('button', { name: 'Nuevo servicio' }).click();
    await this.page.getByTestId('service-name-input').fill(name);
    await this.page.getByTestId('service-description-input').fill(description);
    await this.page.getByTestId('service-price-input').fill(String(price));
    if (minHours) {
      await this.page.getByTestId('service-pricing-hourly').check();
      await this.page.getByTestId('service-min-hours-input').fill(String(minHours));
      await this.page.getByTestId('service-max-hours-input').fill(String(maxHours));
    } else {
      await this.page.getByTestId('service-duration-input').fill(String(duration));
    }
    for (const id of professionalIds) await this.page.getByTestId(`service-professional-${id}`).check();
    await this.page.getByTestId('service-save').click();
    await expect(this.row('service', name)).toBeVisible();
  }

  async saveSchedule() {
    await this.page.getByTestId('schedule-save').click();
  }
}
