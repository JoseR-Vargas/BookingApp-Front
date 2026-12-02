// ===== ALTA DE NEGOCIOS =====
// POST /api/signup creates the business, its first owner and the cookie session in one operation.

import { apiClient } from '../core/apiClient.js';
import { authService } from './authService.js';

export async function signUpBusiness({ businessName, adminName, email, password, slug, planId }) {
  const body = { businessName, adminName, email, password };
  // The paid plan the owner wants to try, with the free trial of the gateway (spec 35).
  if (planId) body.planId = planId;
  if (slug) body.slug = slug;
  const created = await apiClient.post('/api/signup', body);
  const tenant = created && created.tenant;
  if (!tenant || !tenant.slug || !created.user) {
    throw new Error('No pudimos crear tu negocio. Intenta nuevamente.');
  }
  authService.startAccountSession(tenant.slug, created.user);
  // Where the owner authorizes the card; absent when the backend could not create it (spec 35).
  return { slug: tenant.slug, name: tenant.name, user: created.user, checkoutUrl: created.checkoutUrl || null };
}
