// ===== SELECCIÓN DE SERVICIOS =====
// Pure rules for a booking made of several services performed back-to-back by ONE professional.
// A service is `{ id, price, duration, professionals: string[], mode }` (as served by GET /api/catalog).
// SPEC 52: a service in `location` mode has no professional and is booked against the location.

const sumBy = (services, key) => services.reduce((total, service) => total + service[key], 0);

export const getTotalPrice = (services) => sumBy(services, 'price');

export const getTotalDuration = (services) => sumBy(services, 'duration');

export const getServiceIds = (services) => services.map((service) => service.id);

/** Adds the service when it is not selected yet, removes it (matched by id) otherwise. */
export function toggleService(services, service) {
  return services.some((selected) => selected.id === service.id)
    ? services.filter((selected) => selected.id !== service.id)
    : [...services, service];
}

/** Ids of the professionals that offer EVERY service (none for an empty selection). */
export function getCommonProfessionalIds(services) {
  if (services.length === 0) return [];
  const [first, ...rest] = services;
  return first.professionals.filter((id) => rest.every((service) => service.professionals.includes(id)));
}

export function offersAllServices(professionalId, services) {
  return services.every((service) => service.professionals.includes(professionalId));
}

/** True for a selection (never empty) booked against the location, without professional. */
export const isLocationSelection = (services) => (
  services.length > 0 && services.every((service) => service.mode === 'location')
);

/** Services with and without professional are never booked together. */
export function mixesModes(services, candidate) {
  return services.length > 0 && isLocationSelection(services) !== isLocationSelection([candidate]);
}

/** A service can join the selection only if some professional would still offer all of them (or none needs one). */
export function canAddService(services, candidate) {
  if (mixesModes(services, candidate)) return false;
  if (isLocationSelection([candidate])) return true;
  return getCommonProfessionalIds([...services, candidate]).length > 0;
}
