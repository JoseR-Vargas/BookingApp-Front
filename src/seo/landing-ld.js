// JSON-LD of the landing (SPEC 45): the product and the company behind it.

import { SITE_META } from './route-meta.js';
import { CONTACT } from '../components/landing/landingContent.js';

/** `landingJsonLd(siteUrl)` -> [SoftwareApplication, Organization]. */
export function landingJsonLd(siteUrl) {
  const url = `${siteUrl}/`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'BookingApp',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'es-UY',
      url,
      description: SITE_META['/'].description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'BookingApp',
      url,
      logo: `${siteUrl}/icon-512.png`,
      contactPoint: { '@type': 'ContactPoint', email: CONTACT.email, contactType: 'sales', areaServed: 'UY' },
    },
  ];
}
