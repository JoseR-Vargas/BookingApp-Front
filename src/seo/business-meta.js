// Meta of the booking page of a business (SPEC 45): title, description, canonical and a
// LocalBusiness JSON-LD built from its brand and its catalog.

import { SITE_URL } from './site-url.js';

const DESCRIPTION_MAX = 160;
const LISTED_SERVICES = 3;

const postalAddress = (streetAddress) => ({ '@type': 'PostalAddress', streetAddress, addressCountry: 'UY' });

function description(name, services) {
  const listed = services.slice(0, LISTED_SERVICES).map((service) => service.name).join(', ');
  // A business without services yet has no list to show after the colon.
  const offer = listed ? `: ${listed}` : '';
  return `Reservá tu turno en ${name}${offer}. Elegí día y hora en minutos.`.slice(0, DESCRIPTION_MAX);
}

function localBusiness({ name, url, logoUrl, locations }) {
  const addressed = locations
    .map((location) => ({ name: location.name, address: (location.address || '').trim() }))
    .filter((location) => location.address);
  const ld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name, url };
  if (logoUrl) ld.image = logoUrl;
  // One location is the address of the business; several are its places.
  if (addressed.length === 1) ld.address = postalAddress(addressed[0].address);
  if (addressed.length > 1) {
    ld.location = addressed.map((location) => ({ '@type': 'Place', name: location.name, address: postalAddress(location.address) }));
  }
  ld.potentialAction = { '@type': 'ReserveAction', target: url };
  return ld;
}

/** `businessMeta({ name, slug, logoUrl, services, locations })` -> the meta for usePageMeta. */
export function businessMeta({ name, slug, logoUrl = null, services = [], locations = [] }) {
  const url = `${SITE_URL}/n/${slug}`;
  return {
    title: `${name} — Reservá tu turno online`,
    description: description(name, services),
    robots: 'index, follow',
    canonical: url,
    jsonLd: localBusiness({ name, url, logoUrl, locations }),
  };
}
