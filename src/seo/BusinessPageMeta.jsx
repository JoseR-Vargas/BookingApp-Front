// Applies the meta of the booking page once the brand and the catalog of the business are loaded
// (SPEC 45). Renders inside the CatalogProvider of Home. The default business stays noindex.

import { useBranding } from '../state/brandingState.jsx';
import { useCatalog } from '../state/catalogState.jsx';
import { DEFAULT_BUSINESS_SLUG } from '../tenancy/tenant-link.js';
import { useTenant } from '../tenancy/tenant-context.jsx';
import { businessMeta } from './business-meta.js';
import usePageMeta from './usePageMeta.js';

export default function BusinessPageMeta() {
  const { slug } = useTenant();
  const { businessName, logoUrl, status: brandStatus } = useBranding();
  const { services, locations, status: catalogStatus } = useCatalog();
  const ready = Boolean(slug) && slug !== DEFAULT_BUSINESS_SLUG && Boolean(businessName)
    && brandStatus === 'ready' && catalogStatus === 'ready';
  usePageMeta(ready ? businessMeta({ name: businessName, slug, logoUrl, services, locations }) : null);
  return null;
}
