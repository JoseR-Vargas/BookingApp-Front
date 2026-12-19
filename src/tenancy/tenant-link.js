// ===== ENLACES POR NEGOCIO =====
// Builds an in-app path for a business: the default one keeps the plain path.

/** `tenantPath('sur', '/admin')` -> `/n/sur/admin`; `tenantPath(null, '/admin')` -> `/admin`. */
export function tenantPath(slug, path = '/') {
  if (!slug) return path;
  return path === '/' ? `/n/${slug}` : `/n/${slug}${path}`;
}

// The business that answers when the URL names none (the backend's DEFAULT_TENANT_SLUG).
export const DEFAULT_BUSINESS_SLUG = 'principal';

/** `bookingPath('sur')` -> `/n/sur`; `bookingPath(null)` -> `/n/principal` (never the product home). */
export const bookingPath = (slug) => `/n/${slug || DEFAULT_BUSINESS_SLUG}`;
