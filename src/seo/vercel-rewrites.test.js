// SPEC 45: the order of the rewrites decides which HTML each path gets.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const { rewrites } = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'));

describe('vercel.json rewrites (SPEC 45)', () => {
  it('serves the sitemap and the prerendered pages first, then the backend, then the SPA shell', () => {
    expect(rewrites.map((rule) => rule.source)).toEqual(['/sitemap.xml', '/', '/terminos', '/privacidad', '/api/:path*', '/socket.io/:path*', '/(.*)']);
    expect(rewrites[0].destination).toBe('https://booking-app-back.vercel.app/api/seo/sitemap.xml');
    expect(rewrites.slice(1, 4).map((rule) => rule.destination)).toEqual(['/index.html', '/terminos.html', '/privacidad.html']);
    expect(rewrites.at(-1).destination).toBe('/spa.html');
  });
});
