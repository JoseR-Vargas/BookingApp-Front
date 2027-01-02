// ===== PLATFORM SERVICE =====
// The owner of the system (not a business) sees the aggregated signals of every business. The
// routes open with the session cookie of the owner account (spec 27): there is no key in the
// browser. It never reads the data of a client.

import { apiClient } from '../core/apiClient.js';

/** Every platform route travels with the cookie of the owner session. */
function platformRequest(method, path, body) {
  if (method === 'GET') return apiClient.get(path);
  return apiClient.request(method, path, body);
}

const json = async (promise) => {
  const raw = await promise;
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
};

export const listBusinesses = () => json(platformRequest('GET', '/api/platform/tenants'));
export const getBusiness = (id) => json(platformRequest('GET', `/api/platform/tenants/${id}`));
export const getPlatformMetrics = () => json(platformRequest('GET', '/api/platform/metrics'));
export const suspendBusiness = (id) => json(platformRequest('POST', `/api/platform/tenants/${id}/suspend`));
export const reactivateBusiness = (id) => json(platformRequest('POST', `/api/platform/tenants/${id}/reactivate`));
export const extendTrial = (id, days) => json(platformRequest('POST', `/api/platform/tenants/${id}/trial`, { days }));
/** Lets a business undo one more cancellation (spec 36): its owner used the one it had. */
export const allowResume = (id) => json(platformRequest('POST', `/api/platform/tenants/${id}/resume`));
/**
 * Creates a business from the dashboard (spec 51): the fields of the sign-up without password nor plan.
 * The admin gets an email to create the password; `invitationSent` says whether it left.
 */
export const createBusiness = ({ businessName, slug, adminName, email, country }) => json(
  platformRequest('POST', '/api/platform/tenants', { businessName, slug, adminName, email, country }),
);
/** Sends a new invitation link of 7 days; the previous ones stop working (spec 51). */
export const resendInvitation = (id) => json(platformRequest('POST', `/api/platform/tenants/${id}/invitation`));
/** Only while the business has no booking (spec 60): the backend refuses it otherwise. */
export const changeCountry = (id, country) => json(platformRequest('PATCH', `/api/platform/tenants/${id}/country`, { country }));
export const changePlan = (id, planId) => json(platformRequest('POST', `/api/platform/tenants/${id}/plan`, { planId }));

/**
 * Deletes the business and everything of it. The body carries the slug of the business: the
 * backend refuses a deletion that is not confirmed, so a slip of the mouse does not erase a year of
 * bookings. The events of the payments are kept (the audit trail of the installation).
 */
export const deleteBusiness = (id, confirm) => json(platformRequest('DELETE', `/api/platform/tenants/${id}`, { confirm }));
