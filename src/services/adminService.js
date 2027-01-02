// ===== SERVICIO DE ADMINISTRACIÓN =====
// Lógica del panel admin — sin referencias al DOM.

import { currentTenantSlug } from '../tenancy/tenant-resolver.js';
import { tenantPath } from '../tenancy/tenant-link.js';
import { apiClient } from '../core/apiClient.js';
import { adminCatalogSchema } from '../schemas/api/catalog.schema.js';
import { bookingListSchema, statisticsSchema } from '../schemas/api/booking.schema.js';
import { parseResponse } from '../schemas/parse-response.js';
import { authService } from './authService.js';

// Every admin route requires the admin session, which travels in its HttpOnly cookie (the HTTP client
// sends credentials). This is the single place where an expired/invalid session is handled: the session is cleared and the
// browser goes back to /login (hard navigation, so no stale panel state survives). The error is
// still rethrown so callers stop their own flow.
async function adminRequest(method, path, body) {
  try {
    if (method === 'GET' || method === 'DELETE') {
      return await apiClient[method.toLowerCase()](path);
    }
    return await apiClient[method.toLowerCase()](path, body);
  } catch (error) {
    if (error && error.status === 401) {
      authService.logout();
      window.location.assign(tenantPath(currentTenantSlug(), '/login') + '?expired=1');
    }
    throw error;
  }
}

// ----- Bookings (the backend protects them with the admin session) -----
// The public booking calls (create, availability, cancel by link) live in bookingService and
// cancellationService.

export const getBookings = async () => parseResponse(bookingListSchema, await adminRequest('GET', '/api/bookings'));

// The ids of the latest bookings: what the panel polls to know that a booking arrived
// (there is no live socket in a serverless deployment). It carries no data of the client.
export const getRecentBookingIds = async () => {
  const answer = await adminRequest('GET', '/api/bookings/ids');
  return Array.isArray(answer && answer.ids) ? answer.ids : [];
};

export const getStatistics = async () => parseResponse(statisticsSchema, await adminRequest('GET', '/api/bookings/statistics'));

// Erases the booking and its history. Use cancelBooking to just free the slot.
export const deleteBooking = (id) => adminRequest('DELETE', '/api/bookings/' + id);

// Frees the slot and keeps the booking in the history, with no time restriction (the one-minute
// cutoff only applies to the client's cancel link).
export const cancelBooking = (id) => adminRequest('PATCH', '/api/bookings/' + id, { status: 'cancelled' });

// ----- Business configuration -----

export const getAdminCatalog = async () => parseResponse(adminCatalogSchema, await adminRequest('GET', '/api/admin/catalog'));

export const createProfessional = (data) => adminRequest('POST', '/api/admin/professionals', data);
export const updateProfessional = (id, data) => adminRequest('PATCH', '/api/admin/professionals/' + id, data);

// Profile photo (SPEC 04). `createProfessional` also takes an optional `photoDataUrl` so the
// professional and the photo are saved in one request. Both data URLs come from resizeToSquareJpeg.
/** @param dataUrl {string} 'data:image/jpeg;base64,...' (PNG, JPEG or WebP, up to 200 KB) */
export const uploadProfessionalPhoto = (id, dataUrl) =>
  adminRequest('PUT', '/api/admin/professionals/' + id + '/photo', { dataUrl });
export const deleteProfessionalPhoto = (id) => adminRequest('DELETE', '/api/admin/professionals/' + id + '/photo');
// Soft delete: the professional stays in the database, inactive ("Desactivar").
export const deleteProfessional = (id) => adminRequest('DELETE', '/api/admin/professionals/' + id);
// Permanent delete ("Eliminar"). The backend answers 409 with a readable message while the
// professional still has future confirmed bookings or is the only one offering a service.
export const deleteProfessionalPermanently = (id) =>
  adminRequest('DELETE', '/api/admin/professionals/' + id + '/permanent');

export const createService = (data) => adminRequest('POST', '/api/admin/services', data);
export const updateService = (id, data) => adminRequest('PATCH', '/api/admin/services/' + id, data);
// Soft delete: the service stays in the database, inactive ("Desactivar").
export const deleteService = (id) => adminRequest('DELETE', '/api/admin/services/' + id);
// Permanent delete ("Eliminar"). The backend answers 409 with a readable message while the
// service still has future confirmed bookings.
export const deleteServicePermanently = (id) =>
  adminRequest('DELETE', '/api/admin/services/' + id + '/permanent');

/** @param weekly {Record<0..6, {closed:true}|{closed:false,open:'HH:mm',close:'HH:mm'}>} all 7 days */
// `startIntervalMinutes` (SPEC 05) is optional: left out, the backend keeps the stored value.
export const saveSchedule = (weekly, startIntervalMinutes) => adminRequest(
  'PUT',
  '/api/admin/schedule',
  startIntervalMinutes === undefined ? { weekly } : { weekly, startIntervalMinutes },
);

// ----- Brand (SPEC 03): colors, business name and logo -----

/** @param branding {{ businessName: string|null, colors: {accent, background, text, button} }} */
export const saveBranding = (branding) => adminRequest('PUT', '/api/admin/branding', branding);
/** @param dataUrl {string} 'data:image/png;base64,...' (PNG, JPEG or WebP, up to 200 KB) */
export const uploadLogo = (dataUrl) => adminRequest('PUT', '/api/admin/branding/logo', { dataUrl });
/** Replaces every text of the home (SPEC 53); an empty or missing one goes back to its default. */
export const saveHomeTexts = (homeTexts) => adminRequest('PUT', '/api/admin/branding/home-texts', homeTexts);
export const deleteLogo = () => adminRequest('DELETE', '/api/admin/branding/logo');
/**
 * The photo behind the header of the home (SPEC 61). Without `dataUrl` only the settings of the saved one change.
 * @param image {{dataUrl?: string, focus: {x: number, y: number}, intensity: 'soft'|'medium'|'strong'}}
 */
export const saveHeroImage = (image) => adminRequest('PUT', '/api/admin/branding/hero-image', image);
export const deleteHeroImage = () => adminRequest('DELETE', '/api/admin/branding/hero-image');

/**
 * Settings of the public availability page (SPEC 07).
 * @param settings {{enabled: boolean, days: number, serviceIds: string[]|null}} `null` = every active service
 */
export const savePublicAvailability = (settings) => adminRequest('PUT', '/api/admin/public-availability', settings);

// ----- Locations (SPEC 08) -----

/** @param data {{name: string, address: string}} */
export const createLocation = (data) => adminRequest('POST', '/api/admin/locations', data);
/** @param data {{name: string, address: string, active: boolean}} */
export const updateLocation = (id, data) => adminRequest('PUT', '/api/admin/locations/' + id, data);
/** Same body as `saveSchedule`, for one location. `startIntervalMinutes` left out keeps the stored value. */
export const saveLocationSchedule = (id, weekly, startIntervalMinutes) => adminRequest(
  'PUT',
  '/api/admin/locations/' + id + '/schedule',
  startIntervalMinutes === undefined ? { weekly } : { weekly, startIntervalMinutes },
);

// ----- Accounts of the business (owner only, spec 20) -----
export const listUsers = () => adminRequest('GET', '/api/admin/users');
export const createUser = (data) => adminRequest('POST', '/api/admin/users', data);
export const changeUserRole = (id, role) => adminRequest('PATCH', '/api/admin/users/' + id + '/role', { role });
export const deactivateUser = (id) => adminRequest('POST', '/api/admin/users/' + id + '/deactivate');
export const rotateUserPassword = (id, password) => adminRequest('PUT', '/api/admin/users/' + id + '/password', { password });

// ----- Reminders of the business (owner only, spec 24) -----
export const getReminders = () => adminRequest('GET', '/api/admin/reminders');
export const saveReminders = (config) => adminRequest('PUT', '/api/admin/reminders', config);

// ----- Session and trial of the business (spec 21) -----
// `trial` is null when the business has no trial; otherwise { endsAt, daysLeft, bookingsMade, bookingQuota, blocked }.
export const getSessionState = async () => {
  const state = await adminRequest('GET', '/api/admin/session');
  return {
    user: state && state.user ? state.user : null,
    trial: state && state.trial ? state.trial : null,
    storage: state && state.storage ? state.storage : null,
    plan: state && state.plan ? state.plan : null,
    // false keeps the business closed to the public until the owner opens the link (spec 34); absent = confirmed.
    emailVerified: state && state.emailVerified === false ? false : true,
    // The business was born with the trial with a card and still has no plan (spec 35).
    planRequired: Boolean(state && state.planRequired),
  };
};

// ----- The link that confirms the email of the owner (spec 34) -----
export const resendEmailVerification = () => adminRequest('POST', '/api/admin/email/resend');

// ----- Subscription of the business (owner only, spec 23) -----
// `checkoutUrl` is where the payment gateway takes the owner to pay.
/**
 * The owner came back from the payment page with the id of its subscription (spec 35): the backend asks the
 * gateway directly instead of waiting for its notice. Answers `{ confirmed, subscription }`.
 */
export const confirmCheckout = (preapprovalId) => adminRequest('POST', '/api/admin/subscription/confirm', { preapprovalId });
export const startCheckout = (planId) => adminRequest('POST', '/api/admin/subscription/checkout', { planId });
export const cancelSubscription = () => adminRequest('POST', '/api/admin/subscription/cancel');
export const resumeSubscription = () => adminRequest('POST', '/api/admin/subscription/resume');

