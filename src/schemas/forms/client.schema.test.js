import { describe, expect, it } from 'vitest';
import { validate } from '../validate.js';
import { clientSchema, CLIENT_FORM_MESSAGE } from './client.schema.js';

const VALID = { name: 'Ana Pérez', id: '', email: 'ana@example.com', phone: '+598 98 114 696', notes: '' };

describe('clientSchema (booking client step)', () => {
  it('uses the exact toast message of the booking flow', () => {
    expect(CLIENT_FORM_MESSAGE).toBe('Por favor completa todos los campos requeridos');
  });

  it('accepts a complete client, with the optional id and notes empty', () => {
    expect(validate(clientSchema, VALID)).toBeNull();
  });

  it.each(['name', 'email', 'phone'])('rejects an empty %s with the required-fields message', (field) => {
    expect(validate(clientSchema, { ...VALID, [field]: '' })).toBe(CLIENT_FORM_MESSAGE);
  });

  it.each(['id', 'notes'])('does not require %s', (field) => {
    expect(validate(clientSchema, { ...VALID, [field]: '' })).toBeNull();
  });

  it('keeps the native rule: a whitespace-only name or phone still counts as filled in', () => {
    expect(validate(clientSchema, { ...VALID, name: '   ', phone: ' ' })).toBeNull();
  });

  it.each(['plainaddress', 'ana@', '@example.com', 'ana@@example.com', 'ana example@x.com', 'ana@-bad.com'])(
    'rejects the invalid email %j',
    (email) => {
      expect(validate(clientSchema, { ...VALID, email })).toBe(CLIENT_FORM_MESSAGE);
    },
  );

  // `a@b` (a domain with no dot) is accepted by the native input but refused by the backend since
  // spec 42, so the form refuses it too (see the backend-rule block below).
  it.each(['ana+tag@example.co.uk', "o'brien@example.com", '  ana@example.com  '])(
    'accepts %j like the native email input does',
    (email) => {
      expect(validate(clientSchema, { ...VALID, email })).toBeNull();
    },
  );
});

// SPEC 42: the backend answers 400 past these caps, so the form never lets a customer get there.
describe('clientSchema caps (spec 42)', () => {
  const email = (length) => `${'a'.repeat(length - '@example.com'.length)}@example.com`;

  it.each([
    ['name', 'a'.repeat(80)],
    ['email', email(254)],
    ['phone', '1'.repeat(30)],
    ['notes', 'n'.repeat(500)],
  ])('accepts a %s right at its cap', (field, value) => {
    expect(validate(clientSchema, { ...VALID, [field]: value })).toBeNull();
  });

  it.each([
    ['name', 'a'.repeat(81), 'El nombre puede tener hasta 80 caracteres.'],
    ['email', email(255), 'El email puede tener hasta 254 caracteres.'],
    ['phone', '1'.repeat(31), 'El teléfono puede tener hasta 30 caracteres.'],
    ['notes', 'n'.repeat(501), 'Las notas pueden tener hasta 500 caracteres.'],
  ])('rejects a %s one character over its cap', (field, value, message) => {
    expect(validate(clientSchema, { ...VALID, [field]: value })).toBe(message);
  });
});

// The booking payload is HTML-escaped before it is sent (bookingService.buildBookingPayload), and the
// backend caps what arrives: the caps must hold on the escaped text, or a customer gets a 400.
describe('clientSchema caps measure the escaped text the backend receives (spec 42)', () => {
  it('rejects notes that fit typed but go over 500 once escaped', () => {
    const notes = `${'n'.repeat(496)}&`; // 497 typed, 501 escaped (& -> &amp;)
    expect(validate(clientSchema, { ...VALID, notes })).toBe('Las notas pueden tener hasta 500 caracteres.');
  });

  it('accepts notes of exactly 500 once escaped', () => {
    const notes = `${'n'.repeat(495)}&`; // 496 typed, 500 escaped
    expect(validate(clientSchema, { ...VALID, notes })).toBeNull();
  });

  it('rejects a name with quotes that goes over 80 once escaped', () => {
    const name = `${'a'.repeat(75)}"`; // 76 typed, 81 escaped (" -> &quot;)
    expect(validate(clientSchema, { ...VALID, name })).toBe('El nombre puede tener hasta 80 caracteres.');
  });
});

// The backend requires a dot in the domain (spec 42): the form must refuse what the backend refuses,
// or a customer with a typo gets the generic 400 instead of the form message.
describe('clientSchema email matches the backend rule (spec 42)', () => {
  it('rejects an email whose domain has no dot', () => {
    expect(validate(clientSchema, { ...VALID, email: 'juan@gmail' })).toBe(CLIENT_FORM_MESSAGE);
  });

  it('still accepts a normal address', () => {
    expect(validate(clientSchema, { ...VALID, email: 'juan@gmail.com' })).toBeNull();
  });
});
