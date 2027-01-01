// ===== SELECCIÓN DE SERVICIOS =====
// Pure rules for a booking made of several services performed back-to-back by ONE professional.
// A service is `{ id, price, duration, professionals: string[], mode }` (as served by GET /api/catalog).
// SPEC 56: with `pricing: 'hourly'`, `price` is the price of one hour, `duration` the minimum and
// `maxDuration` the maximum; the selected service carries the time the client chose in `chosenDuration`.
// SPEC 52: a service in `location` mode has no professional and is booked against the location.

export const isHourly = (service) => service.pricing === 'hourly';

const durationOf = (service) => service.chosenDuration ?? service.duration;

// Same formula as the backend, which has the last word.
const priceOf = (service) => (
  isHourly(service) ? Math.round((service.price * durationOf(service)) / 60) : service.price
);

const sumBy = (services, valueOf) => services.reduce((total, service) => total + valueOf(service), 0);

export const getTotalPrice = (services) => sumBy(services, priceOf);

export const getTotalDuration = (services) => sumBy(services, durationOf);

export const getServiceIds = (services) => services.map((service) => service.id);

/** True for a service by the hour, which is always booked alone. */
export const isHourlySelection = (services) => services.some(isHourly);

/** Minutes the client chose; undefined when the price is fixed (there is nothing to choose). */
export const getChosenDuration = (services) => {
  const service = services.find(isHourly);
  return service && durationOf(service);
};

/** The selection with other hours, kept inside the limits of the service. */
export const setChosenDuration = (services, minutes) => services.map((service) => (
  isHourly(service)
    ? { ...service, chosenDuration: Math.min(Math.max(minutes, service.duration), service.maxDuration) }
    : service
));

/** A service by the hour joins no other service, nor the other way round. */
export const mixesHourly = (services, candidate) => (
  services.length > 0 && isHourlySelection([...services, candidate])
);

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
  if (mixesHourly(services, candidate) || mixesModes(services, candidate)) return false;
  if (isLocationSelection([candidate])) return true;
  return getCommonProfessionalIds([...services, candidate]).length > 0;
}
