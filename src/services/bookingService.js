// ===== SERVICIO DE RESERVAS =====
// Lógica de negocio pura — sin referencias al DOM.

import { apiClient } from '../core/apiClient.js';
import { availabilityCheckSchema, availabilitySchema } from '../schemas/api/availability.schema.js';
import { createdBookingSchema } from '../schemas/api/booking.schema.js';
import { parseResponse } from '../schemas/parse-response.js';
import { sanitizeInput } from '../utils/sanitize.js';
import { getChosenDuration, getServiceIds } from '../utils/serviceSelection.js';

export async function createBooking(bookingData) {
  return parseResponse(createdBookingSchema, await apiClient.post('/api/bookings', bookingData, { timeout: 30000 }));
}

// Free start times per professional (offering ALL the services) for the back-to-back block of the services.
// `options.locationId` (SPEC 08) picks the location; left out, the backend uses the default one.
// `options.duration` (SPEC 56): the minutes chosen for a service by the hour.
export async function getAvailability(date, serviceIds, options) {
  const { locationId, duration, ...requestOptions } = options || {};
  let query = `date=${encodeURIComponent(date)}&serviceIds=${serviceIds.map(encodeURIComponent).join(',')}`;
  if (locationId) query += `&locationId=${encodeURIComponent(locationId)}`;
  if (duration) query += `&duration=${duration}`;
  return parseResponse(availabilitySchema, await apiClient.get(`/api/availability?${query}`, requestOptions));
}

// Last-second check that the WHOLE window (sum of the service durations) is still free.
export async function checkAvailability(date, time, professionalId, serviceIds, locationId, duration) {
  const body = { date, time, serviceIds };
  // Services without professional (SPEC 52) are checked against the location.
  if (professionalId) body.professionalId = professionalId;
  if (locationId) body.locationId = locationId;
  if (duration) body.duration = duration;
  const { available } = parseResponse(availabilityCheckSchema, await apiClient.post('/api/bookings/availability', body));
  return available;
}

// Builds the wire shape of POST /api/bookings.
// User-provided text is escaped here (same escaping as legacy getFormData) for data compatibility.
export function buildBookingPayload({ formData, services, professional, date, time, location }) {
  const duration = getChosenDuration(services);
  const payload = {
    client: {
      name: sanitizeInput(formData.name),
      id: sanitizeInput(formData.id || ''),
      email: sanitizeInput(formData.email),
      phone: sanitizeInput(formData.phone),
    },
    // Only ids travel: the backend takes name, price and duration from its catalog. A service by the
    // hour adds the time the client chose (SPEC 56), never its price.
    services: getServiceIds(services).map((id) => (duration ? { id, duration } : { id })),
    // SPEC 52: services without professional are booked without one.
    ...(professional && { professional: { id: professional.id, name: professional.name } }),
    date,
    time,
    notes: sanitizeInput(formData.notes),
    status: 'confirmed',
  };
  // SPEC 08: only a business with several locations picks one; the backend uses the default otherwise.
  if (location) payload.location = { id: location.id };
  return payload;
}
