// Server renderer of the build (SPEC 45): `vite build --ssr src/prerender/entry.jsx` turns this into
// dist-ssr/entry.js, and scripts/prerender.mjs writes each page below as real HTML. The client still
// mounts with createRoot (no hydration) and replaces this markup with the same content.

import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import SaasSite from '../pages/SaasSite.jsx';
import Terms from '../pages/Terms.jsx';
import Privacy from '../pages/Privacy.jsx';

export { pageHead } from '../seo/page-head.js';

// The same element each route of App renders.
const PAGES = {
  '/': SaasSite,
  '/terminos': Terms,
  '/privacidad': Privacy,
};

/** Route and output file of every prerendered page. */
export const PRERENDERED = [
  { route: '/', file: 'index.html' },
  { route: '/terminos', file: 'terminos.html' },
  { route: '/privacidad', file: 'privacidad.html' },
];

/** The markup of the page at `route`, rendered without a browser. */
export function render(route) {
  const Page = PAGES[route];
  if (!Page) throw new Error(`No prerendered page for ${route}`);
  return renderToString(
    <StaticRouter location={route}>
      <Page />
    </StaticRouter>,
  );
}
