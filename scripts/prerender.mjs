// Second half of the build (SPEC 45). After `vite build` (the SPA, in dist/) and
// `vite build --ssr src/prerender/entry.jsx` (the renderer, in dist-ssr/), this writes:
//   dist/spa.html                                    the empty SPA, as Vite built it (neutral meta)
//   dist/index.html, terminos.html, privacidad.html  each page rendered inside #root, with its own meta
//   dist/robots.txt                                  everything allowed but /api/, and the sitemap
// Env: VITE_SITE_URL (default https://www.bookingapp.lat), VITE_GOOGLE_SITE_VERIFICATION (optional).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { siteUrlFrom } from '../src/seo/default-site-url.js';

const PAGE_BLOCK = /<!-- seo:page -->[\s\S]*?<!-- \/seo:page -->/;
const EMPTY_ROOT = '<div id="root"></div>';

const robotsTxt = (siteUrl) => `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${siteUrl}/sitemap.xml\n`;

function pageHtml(template, head, body) {
  if (!PAGE_BLOCK.test(template)) throw new Error('index.html has no <!-- seo:page --> block to replace');
  if (!template.includes(EMPTY_ROOT)) throw new Error(`index.html has no ${EMPTY_ROOT}`);
  // Functions as replacements: a "$" in the content is written as is.
  return template
    .replace(PAGE_BLOCK, () => head)
    .replace(EMPTY_ROOT, () => `<div id="root">${body}</div>`);
}

/** `entry`: the built renderer ({ PRERENDERED, render, pageHead }). Writes every file into `distDir`. */
export async function prerender({ distDir, entry, siteUrl, verification = null }) {
  // A second run starts again from the SPA it already set aside: index.html is the landing by then.
  const spa = path.join(distDir, 'spa.html');
  const template = fs.readFileSync(fs.existsSync(spa) ? spa : path.join(distDir, 'index.html'), 'utf8');
  fs.writeFileSync(spa, template);
  entry.PRERENDERED.forEach(({ route, file }) => {
    const html = pageHtml(template, entry.pageHead(route, { verification }), entry.render(route));
    fs.writeFileSync(path.join(distDir, file), html);
  });
  fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt(siteUrl));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const entry = await import(pathToFileURL(path.join(root, 'dist-ssr', 'entry.js')).href);
  await prerender({
    distDir: path.join(root, 'dist'),
    entry,
    siteUrl: siteUrlFrom(process.env.VITE_SITE_URL),
    verification: process.env.VITE_GOOGLE_SITE_VERIFICATION || null,
  });
  console.log('prerender: dist/index.html, terminos.html, privacidad.html, spa.html, robots.txt');
}
