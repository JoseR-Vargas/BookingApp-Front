import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AGENDA_DAY, CONTACT, FAQ, SCREENS, TRADES, TRIAL_STEPS } from './landingContent.js';

const css = readFileSync('src/index.css', 'utf8');

describe('Landing content (SPEC 38)', () => {
  it('offers the four trades in order, Barbería first', () => {
    expect(TRADES.map((trade) => trade.label)).toEqual(['Barbería', 'Estética', 'Consultorio', 'Tatuajes']);
  });

  it.each(TRADES.map((trade) => [trade.id, trade]))('%s has a business, a service, a duration and free slots', (_id, trade) => {
    expect(trade.business).toBeTruthy();
    expect(trade.service).toBeTruthy();
    expect(trade.minutes).toBeGreaterThan(0);
    expect(trade.taken.every((time) => trade.slots.includes(time))).toBe(true);
    expect(trade.slots.some((time) => !trade.taken.includes(time))).toBe(true);
  });

  it('asks the five questions of the spec, in that order', () => {
    expect(FAQ.map((item) => item.question)).toEqual([
      '¿Me cobran durante la prueba?',
      '¿Cómo cancelo?',
      '¿Mis clientes necesitan crear cuenta?',
      '¿Necesito instalar algo?',
      '¿Quién ve los datos de mis clientes?',
    ]);
    FAQ.forEach((item) => expect(item.answer.length).toBeGreaterThan(20));
  });

  it('never promises WhatsApp (removed in SPEC 26)', () => {
    expect(JSON.stringify({ TRADES, FAQ, SCREENS, AGENDA_DAY, TRIAL_STEPS })).not.toMatch(/whatsapp/i);
  });

  it('shows only the email of the owner, never the WhatsApp number (SPEC 49)', () => {
    expect(CONTACT).toEqual({ email: 'jrvn.dev@gmail.com', whatsapp: null });
  });

  it('declares the landing headline size as a token', () => {
    expect(css).toMatch(/--text-landing:\s*clamp\(/);
    expect(css).toMatch(/--text-landing--line-height:/);
  });
});

describe('landing content of SPEC 39', () => {
  it('lists three phone screens of the client and two desktop screens of the owner, with their sizes', () => {
    expect(SCREENS.customer.map((screen) => [screen.src, screen.width, screen.height])).toEqual([
      ['/landing/customer-service', 390, 844],
      ['/landing/customer-time', 390, 844],
      ['/landing/customer-done', 390, 844],
    ]);
    expect(SCREENS.owner.map((screen) => [screen.src, screen.width, screen.height])).toEqual([
      ['/landing/owner-dashboard', 1366, 820],
      ['/landing/owner-bookings', 1366, 820],
    ]);
  });

  it('has a WebP 1x and 2x in public/ for every screen', () => {
    [...SCREENS.customer, ...SCREENS.owner].forEach(({ src }) => {
      expect(() => readFileSync(`public${src}.webp`)).not.toThrow();
      expect(() => readFileSync(`public${src}@2x.webp`)).not.toThrow();
    });
  });

  it('describes the three days of the trial', () => {
    expect(TRIAL_STEPS.map((step) => step.day)).toEqual([1, 21, 22]);
  });

  it('anchors each moment of the day to a time', () => {
    AGENDA_DAY.forEach((entry) => expect(entry.time).toBeTruthy());
  });
});
