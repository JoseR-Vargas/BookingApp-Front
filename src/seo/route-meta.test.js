import { afterEach, describe, expect, it, vi } from 'vitest';
import { SITE_META, metaForPath } from './route-meta.js';
import { SITE_URL } from './site-url.js';

describe('SITE_URL (SPEC 45)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async () => (await import('./site-url.js')).SITE_URL;

  it('defaults to https://www.bookingapp.lat (the host the apex redirects to) without VITE_SITE_URL', async () => {
    vi.stubEnv('VITE_SITE_URL', '');
    expect(await load()).toBe('https://www.bookingapp.lat');
  });

  it('takes VITE_SITE_URL without its trailing slash', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://example.test/');
    expect(await load()).toBe('https://example.test');
  });
});

describe('metaForPath (SPEC 45): indexable pages of the site', () => {
  it('gives / its title, description, absolute canonical and index, follow', () => {
    expect(metaForPath('/')).toEqual({
      title: 'Sistema de reservas y agenda de turnos online | BookingApp',
      description: 'Tus clientes reservan solos, las 24 horas, desde el celular. Agenda de turnos online para barberías, estética, consultorios y más, en Uruguay. Probá 21 días gratis.',
      canonical: `${SITE_URL}/`,
      robots: 'index, follow',
    });
  });

  it('gives /terminos its title, description, canonical and index, follow', () => {
    expect(metaForPath('/terminos')).toEqual({
      title: 'Términos y condiciones | BookingApp',
      description: 'Términos y condiciones de uso de BookingApp, el sistema de reservas online.',
      canonical: `${SITE_URL}/terminos`,
      robots: 'index, follow',
    });
  });

  it('gives /privacidad its title, description, canonical and index, follow', () => {
    expect(metaForPath('/privacidad')).toEqual({
      title: 'Política de privacidad | BookingApp',
      description: 'Cómo BookingApp trata los datos de los negocios y de sus clientes.',
      canonical: `${SITE_URL}/privacidad`,
      robots: 'index, follow',
    });
  });

  it('keeps the titles and descriptions in SITE_META', () => {
    expect(Object.keys(SITE_META)).toEqual(['/', '/terminos', '/privacidad']);
  });
});

describe('metaForPath (SPEC 45): the page of a business', () => {
  it('only gives the canonical of /n/<slug>: the page of the business completes the rest', () => {
    expect(metaForPath('/n/sur')).toEqual({ canonical: `${SITE_URL}/n/sur` });
  });

  it('marks the default business /n/principal noindex, titled BookingApp and with no canonical', () => {
    expect(metaForPath('/n/principal')).toEqual({ title: 'BookingApp', robots: 'noindex', description: null, canonical: null, jsonLd: null });
  });
});

describe('metaForPath (SPEC 45): every other route is noindex', () => {
  it.each([
    '/login',
    '/empezar',
    '/verificar',
    '/recuperar',
    '/restablecer',
    '/owner',
    '/owner/negocios',
    '/plan/fake-checkout',
    '/cancelar/abc',
    '/admin',
    '/admin/config',
    '/disponibilidad',
    '/n/sur/disponibilidad',
    '/n/sur/admin',
    '/n/sur/login',
    '/n/sur/activar',
    '/n/sur/cancelar/abc',
    '/una-ruta-que-no-existe',
  ])('%s is noindex, titled BookingApp and with no canonical', (path) => {
    expect(metaForPath(path)).toEqual({ title: 'BookingApp', robots: 'noindex', description: null, canonical: null, jsonLd: null });
  });
});
