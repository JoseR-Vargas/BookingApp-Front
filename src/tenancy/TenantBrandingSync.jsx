import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useBranding } from '../state/brandingState.jsx';
import { parseTenantPath } from './tenant-resolver.js';

/**
 * Keeps the brand on the business of the route: going to another business (or back to the default one)
 * without a reload loads its own. Rendered once, above the routes.
 */
export default function TenantBrandingSync() {
  const slug = parseTenantPath(useLocation().pathname);
  const { slug: brandSlug, refresh } = useBranding();

  useEffect(() => {
    if (brandSlug !== slug) refresh();
  }, [slug, brandSlug, refresh]);

  return null;
}
