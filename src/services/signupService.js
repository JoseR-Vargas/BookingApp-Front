// ===== ALTA DE NEGOCIOS =====
// POST /api/signup creates the business, its first owner and the cookie session in one operation.

import { apiClient } from '../core/apiClient.js';
import { authService } from './authService.js';

/** The countries that may sign up (spec 60); none when the backend is older or does not answer. */
export async function getSignupCountries() {
  try {
    const answer = await apiClient.get('/api/signup/countries');
    return Array.isArray(answer?.countries) ? answer.countries : [];
  } catch {
    return [];
  }
}

export async function signUpBusiness({ businessName, adminName, email, password, slug, planId, country }) {
  const body = { businessName, adminName, email, password };
  // The paid plan the owner wants to try, with the free trial of the gateway (spec 35).
  if (planId) body.planId = planId;
  if (slug) body.slug = slug;
  if (country) body.country = country;
  const created = await apiClient.post('/api/signup', body);
  const tenant = created && created.tenant;
  if (!tenant || !tenant.slug || !created.user) {
    throw new Error('No pudimos crear tu negocio. Intenta nuevamente.');
  }
  authService.startAccountSession(tenant.slug, created.user);
  // Where the owner authorizes the card; absent when the backend could not create it (spec 35).
  return { slug: tenant.slug, name: tenant.name, user: created.user, checkoutUrl: created.checkoutUrl || null };
}
