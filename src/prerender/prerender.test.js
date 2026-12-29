// @vitest-environment node
// SPEC 45, step 7: the build writes the landing and the legal pages as real HTML, keeps the empty
// SPA in spa.html and writes robots.txt. Runs the real script against the real pages, without a
// browser, so a page that breaks the server render fails here before the deploy.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prerender } from '../../scripts/prerender.mjs';
import * as entry from './entry.jsx';
import { SITE_META } from '../seo/route-meta.js';
import { SITE_URL } from '../seo/site-url.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = fs.readFileSync(path.join(here, '..', '..', 'index.html'), 'utf8');
const LANDING_LINE = 'Sistema de reservas y agenda de turnos online';
const SCRATCH = [];

/** Runs the script on a fresh copy of the SPA template and returns a reader of its output. */
async function build(options = {}) {
  const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prerender-'));
  SCRATCH.push(distDir);
  fs.writeFileSync(path.join(distDir, 'index.html'), TEMPLATE);
  await prerender({ distDir, entry, siteUrl: SITE_URL, ...options });
  return (file) => fs.readFileSync(path.join(distDir, file), 'utf8');
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const metaContent = (html, attribute, key) => {
  const match = new RegExp(`<meta ${attribute}="${escapeRegExp(key)}" content="([^"]*)"`).exec(html);
  return match ? match[1] : null;
};
const titleOf = (html) => /<title>([^<]*)<\/title>/.exec(html)?.[1];
const rootOf = (html) => /<div id="root">([\s\S]*)<\/div>\s*<script/.exec(html)?.[1] ?? '';

let read;
beforeAll(async () => { read = await build(); });
afterAll(() => SCRATCH.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

describe('prerender (SPEC 45): the three pages', () => {
  it.each([
    ['index.html', '/', 'Reservas de citas online para tu negocio', LANDING_LINE],
    ['terminos.html', '/terminos', 'Términos y condiciones', 'Al crear una cuenta, la persona que la crea declara'],
    ['privacidad.html', '/privacidad', 'Política de privacidad', 'BookingApp no almacena números de tarjeta.'],
  ])('%s carries its h1, its real text and its meta', (file, route, heading, text) => {
    const html = read(file);
    const root = rootOf(html);
    expect(root).toMatch(new RegExp(`<h1[^>]*>${escapeRegExp(heading)}</h1>`));
    expect(root).toContain(text);
    expect(titleOf(html)).toBe(SITE_META[route].title);
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(metaContent(html, 'name', 'description')).toBe(SITE_META[route].description);
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}${route}" />`);
    expect(metaContent(html, 'name', 'robots')).toBe('index, follow');
    expect(metaContent(html, 'property', 'og:title')).toBe(SITE_META[route].title);
    expect(metaContent(html, 'property', 'og:description')).toBe(SITE_META[route].description);
    expect(metaContent(html, 'property', 'og:url')).toBe(`${SITE_URL}${route}`);
    expect(metaContent(html, 'property', 'og:image')).not.toBeNull();
    expect(metaContent(html, 'name', 'twitter:title')).toBe(SITE_META[route].title);
  });

  it('gives the landing its SoftwareApplication and Organization JSON-LD', () => {
    const html = read('index.html');
    const ld = JSON.parse(/<script type="application\/ld\+json" data-page-ld>([\s\S]*?)<\/script>/.exec(html)[1]);
    expect(ld).toEqual([
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'BookingApp',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'es-UY',
        url: `${SITE_URL}/`,
        description: SITE_META['/'].description,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'BookingApp',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/icon-512.png`,
        contactPoint: { '@type': 'ContactPoint', email: 'jrvn.dev@gmail.com', contactType: 'sales', areaServed: 'UY' },
      },
    ]);
  });

  it('gives the legal pages no JSON-LD', () => {
    expect(read('terminos.html')).not.toContain('application/ld+json');
    expect(read('privacidad.html')).not.toContain('application/ld+json');
  });
});

describe('prerender (SPEC 45): Search Console verification', () => {
  it('leaves the verification meta out without VITE_GOOGLE_SITE_VERIFICATION', () => {
    expect(read('index.html')).not.toContain('google-site-verification');
  });

  it('puts the verification meta on the landing only, when the code is given', async () => {
    const verified = await build({ verification: 'abc123' });
    expect(metaContent(verified('index.html'), 'name', 'google-site-verification')).toBe('abc123');
    expect(verified('terminos.html')).not.toContain('google-site-verification');
    expect(verified('privacidad.html')).not.toContain('google-site-verification');
  });
});

describe('prerender (SPEC 45): the SPA and robots.txt', () => {
  it('keeps the empty SPA, with its neutral meta, in spa.html', () => {
    const spa = read('spa.html');
    expect(spa).toBe(TEMPLATE);
    expect(spa).not.toContain(LANDING_LINE);
    expect(spa).toContain('<div id="root"></div>');
    expect(titleOf(spa)).toBe('BookingApp — Reservas online');
  });

  it('gives the same output when it runs again on its own output', async () => {
    const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prerender-'));
    SCRATCH.push(distDir);
    fs.writeFileSync(path.join(distDir, 'index.html'), TEMPLATE);
    await prerender({ distDir, entry, siteUrl: SITE_URL });
    const first = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    await prerender({ distDir, entry, siteUrl: SITE_URL });
    expect(fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')).toBe(first);
    expect(fs.readFileSync(path.join(distDir, 'spa.html'), 'utf8')).toBe(TEMPLATE);
  });

  it('writes robots.txt pointing at the sitemap of the site', () => {
    expect(read('robots.txt')).toBe(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  });
});

describe('prerender (SPEC 49): the home page says what it is, with no phone number', () => {
  it('carries the label of the demo and never the WhatsApp number', () => {
    const html = read('index.html');
    expect(rootOf(html)).toContain('Así reserva un cliente tuyo');
    expect(html).not.toContain('59898115693');
    expect(html).not.toContain('wa.me');
  });
});
