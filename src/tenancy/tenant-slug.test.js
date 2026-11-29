import { describe, it, expect } from 'vitest';
import { slugify } from './tenant-slug.js';

describe('slugify', () => {
  it.each([
    ['Barbería Don Pepe', 'barberia-don-pepe'],
    ['  Mi   Negocio!! ', 'mi-negocio'],
    ['Ñandú & Co.', 'nandu-co'],
    ['', ''],
    [undefined, ''],
  ])('%s -> %s', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it('never ends with a dash after cutting to 40 characters', () => {
    const slug = slugify(`${'a'.repeat(39)} bbbbb`);
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('slugifyWhileTyping', () => {
  it('turns what the person types into a valid address as they type', async () => {
    const { slugifyWhileTyping } = await import('./tenant-slug.js');
    expect(slugifyWhileTyping('Comercio 2160')).toBe('comercio-2160');
    expect(slugifyWhileTyping('Barbería Don Pepe')).toBe('barberia-don-pepe');
  });

  it('keeps the dash of a space just typed, so the next word can follow', async () => {
    const { slugifyWhileTyping } = await import('./tenant-slug.js');
    expect(slugifyWhileTyping('comercio ')).toBe('comercio-');
  });

  it('drops leading dashes, collapses repeated ones and cuts at 40 characters', async () => {
    const { slugifyWhileTyping } = await import('./tenant-slug.js');
    expect(slugifyWhileTyping('  --a   b')).toBe('a-b');
    expect(slugifyWhileTyping('a'.repeat(60))).toHaveLength(40);
  });
});
