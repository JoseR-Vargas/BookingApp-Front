// Base of every canonical URL (SPEC 45): VITE_SITE_URL without its trailing slash, or the production domain.

import { siteUrlFrom } from './default-site-url.js';

export const SITE_URL = siteUrlFrom(import.meta.env.VITE_SITE_URL);

// The card shown when a link is shared: a 1200×630 capture of the landing hero.
export const OG_IMAGE_PATH = '/og/landing-hero.png';
