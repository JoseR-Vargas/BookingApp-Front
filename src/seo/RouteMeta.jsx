// Applies the meta of the current route (SPEC 45). Mounted once, inside the router, by App.

import { useLocation } from 'react-router-dom';
import { metaForPath } from './route-meta.js';
import { OG_IMAGE_PATH, SITE_URL } from './site-url.js';
import usePageMeta from './usePageMeta.js';

export default function RouteMeta() {
  const { pathname } = useLocation();
  const meta = metaForPath(pathname);
  // The indexable pages of the site share the card of the landing hero.
  usePageMeta(meta.robots === 'index, follow' ? { ...meta, image: `${SITE_URL}${OG_IMAGE_PATH}` } : meta);
  return null;
}
