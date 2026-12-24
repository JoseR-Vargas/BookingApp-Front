// The <head> tags of a prerendered page (SPEC 45): its title, description, robots, canonical,
// Open Graph and Twitter texts, the JSON-LD of the landing and, when given, the Search Console code.
// The share image, the site name and the locale are shared by every page and stay in index.html.

import { landingJsonLd } from './landing-ld.js';
import { metaForPath } from './route-meta.js';
import { SITE_URL } from './site-url.js';

const escapeHtml = (text) => String(text)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// JSON inside <script>: a "<" could close the tag, so it is written as its escape.
const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const metaTag = (attribute, key, content) => `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;

/** `pageHead(pathname, { verification })` -> the tags, one per line. */
export function pageHead(pathname, { verification = null } = {}) {
  const { title, description, canonical, robots } = metaForPath(pathname);
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    metaTag('name', 'description', description),
    metaTag('name', 'robots', robots),
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    metaTag('property', 'og:title', title),
    metaTag('property', 'og:description', description),
    metaTag('property', 'og:url', canonical),
    metaTag('name', 'twitter:title', title),
    metaTag('name', 'twitter:description', description),
  ];
  if (pathname === '/') {
    tags.push(`<script type="application/ld+json" data-page-ld>${scriptJson(landingJsonLd(SITE_URL))}</script>`);
    if (verification) tags.push(metaTag('name', 'google-site-verification', verification));
  }
  return tags.join('\n    ');
}
