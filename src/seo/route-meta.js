// Meta of each route (SPEC 45). Only the landing, the legal pages and the booking page of each
// business are indexed; everything else is noindex. The booking page completes its own meta when
// its brand and catalog load (src/seo/business-meta.js): here it only gets its canonical.

import { DEFAULT_BUSINESS_SLUG } from '../tenancy/tenant-link.js';
import { parseTenantPath } from '../tenancy/tenant-resolver.js';
import { SITE_URL } from './site-url.js';

export const SITE_META = {
  '/': {
    title: 'Sistema de reservas y agenda de turnos online | BookingApp',
    description: 'Tus clientes reservan solos, las 24 horas, desde el celular. Agenda de turnos online para barberías, estética, consultorios y más, en Uruguay. Probá 21 días gratis.',
  },
  '/terminos': { title: 'Términos y condiciones | BookingApp', description: 'Términos y condiciones de uso de BookingApp, el sistema de reservas online.' },
  '/privacidad': { title: 'Política de privacidad | BookingApp', description: 'Cómo BookingApp trata los datos de los negocios y de sus clientes.' },
};

// null removes the tag: after a client navigation from an indexed page, its canonical, description
// and JSON-LD must not stay behind on a noindex route.
const NOINDEX = Object.freeze({ title: 'BookingApp', robots: 'noindex', description: null, canonical: null, jsonLd: null });

// Only the booking page itself (`/n/<slug>`), not the pages below it.
const BUSINESS_PAGE = /^\/n\/[^/]+\/?$/;

/** `metaForPath(pathname)` -> `{ title?, description?, canonical?, robots? }`. */
export function metaForPath(pathname) {
  const site = SITE_META[pathname];
  if (site) {
    return { ...site, canonical: `${SITE_URL}${pathname}`, robots: 'index, follow' };
  }
  if (BUSINESS_PAGE.test(pathname)) {
    const slug = parseTenantPath(pathname);
    if (slug && slug !== DEFAULT_BUSINESS_SLUG) return { canonical: `${SITE_URL}/n/${slug}` };
  }
  return { ...NOINDEX };
}
