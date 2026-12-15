import { describe, expect, it } from 'vitest';
import { validate } from '../validate.js';
import { forgotPasswordSchema, resetPasswordSchema } from './password-reset.schema.js';

describe('forgotPasswordSchema (spec 42)', () => {
  it.each(['ana@sur.com', '  ana@sur.com  '])('accepts %j', (email) => {
    expect(validate(forgotPasswordSchema, { email })).toBeNull();
  });

  it.each(['', 'ana', 'ana@', `${'a'.repeat(250)}@x.com`])('rejects %j', (email) => {
    expect(validate(forgotPasswordSchema, { email })).toBe('Ingresá un email válido.');
  });
});

describe('resetPasswordSchema (spec 42)', () => {
  it('accepts two equal passwords of 10 to 128 characters', () => {
    expect(validate(resetPasswordSchema, { password: 'a'.repeat(10), confirm: 'a'.repeat(10) })).toBeNull();
    expect(validate(resetPasswordSchema, { password: 'a'.repeat(128), confirm: 'a'.repeat(128) })).toBeNull();
  });

  it('rejects 9 characters', () => {
    expect(validate(resetPasswordSchema, { password: 'a'.repeat(9), confirm: 'a'.repeat(9) }))
      .toBe('La contraseña debe tener al menos 10 caracteres.');
  });

  it('rejects 129 characters', () => {
    expect(validate(resetPasswordSchema, { password: 'a'.repeat(129), confirm: 'a'.repeat(129) }))
      .toBe('La contraseña puede tener hasta 128 caracteres.');
  });

  it('rejects two passwords that differ', () => {
    expect(validate(resetPasswordSchema, { password: 'a'.repeat(10), confirm: 'b'.repeat(10) }))
      .toBe('Las contraseñas no coinciden.');
  });
});
