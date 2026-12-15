import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTACT, FAQ, TRADES } from './landingContent.js';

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
    expect(JSON.stringify({ TRADES, FAQ })).not.toMatch(/whatsapp/i);
  });

  it('shows the WhatsApp number of the owner and no email', () => {
    expect(CONTACT).toEqual({ email: null, whatsapp: '59898115693' });
  });

  it('declares the landing headline size as a token', () => {
    expect(css).toMatch(/--text-landing:\s*clamp\(/);
    expect(css).toMatch(/--text-landing--line-height:/);
  });
});
