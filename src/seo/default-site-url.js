// The production domain, used when VITE_SITE_URL is not set (SPEC 45). Plain module: the Vite
// config and scripts/prerender.mjs read it in Node, the app through site-url.js.

// The apex (bookingapp.lat) answers 308 to www, so the canonical is the www host.
export const DEFAULT_SITE_URL = 'https://www.bookingapp.lat';

/** The base of every absolute URL: `value` (or the default) without its trailing slash. */
export const siteUrlFrom = (value) => (value || DEFAULT_SITE_URL).replace(/\/+$/, '');
