// ===== ESTADÍSTICAS DEL PANEL ADMIN =====
// Pure helpers extracted from legacy admin-app.js (recent list, filter, revenue, charts data).

import { getBookingTotalPrice, getServiceNames } from './bookingServices.js';

// Newest first by createdAt. Works on a copy (legacy sorted the fetched array in place).
export function getRecentBookings(bookings, n = 5) {
  return [...(bookings || [])]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, n);
}

// Exact-date filter; an empty date means "no filter".
export function filterByDate(bookings, date) {
  const list = bookings || [];
  return date ? list.filter((b) => b.date === date) : list;
}

export function sumConfirmedRevenue(bookings) {
  return (bookings || [])
    .filter((b) => b.status === 'confirmed')
    .reduce((sum, b) => sum + getBookingTotalPrice(b), 0);
}

// Bookings per month (Jan..Dec) for one year; `date` is 'YYYY-MM-DD'.
export function getMonthlyCounts(bookings, year = new Date().getFullYear()) {
  const counts = Array(12).fill(0);
  (bookings || []).forEach((booking) => {
    const parts = booking.date ? booking.date.split('-') : [];
    if (parts.length === 3 && parseInt(parts[0]) === year) {
      const monthIndex = parseInt(parts[1]) - 1;
      if (monthIndex >= 0 && monthIndex < 12) counts[monthIndex]++;
    }
  });
  return counts;
}

// Per service LINE: a booking with several services adds 1 to each of them.
export function getServiceCounts(bookings) {
  const serviceCounts = {};
  (bookings || []).forEach((booking) => {
    getServiceNames(booking).forEach((name) => {
      serviceCounts[name] = (serviceCounts[name] || 0) + 1;
    });
  });
  return { labels: Object.keys(serviceCounts), data: Object.values(serviceCounts) };
}

/** How the panel names the bookings of services without professional (SPEC 52). */
export const WITHOUT_PROFESSIONAL = 'Sin profesional';

// Legacy records may carry `barber` instead of `professional`. Only an explicit null means there is none.
export function getProfessionalName(booking) {
  if (booking.professional === null && !booking.barber) return WITHOUT_PROFESSIONAL;
  return (booking.professional && booking.professional.name)
    || (booking.barber && booking.barber.name)
    || 'N/A';
}

// Exact professional-name filter; an empty name means "no filter".
export function filterByProfessional(bookings, name) {
  const list = bookings || [];
  return name ? list.filter((b) => getProfessionalName(b) === name) : list;
}

// Distinct professional names found in the bookings, sorted (options of the admin professional filter),
// with "Sin profesional" last when some booking has none.
export function getProfessionalNames(bookings) {
  const names = (bookings || [])
    .map((b) => (b.professional && b.professional.name) || (b.barber && b.barber.name))
    .filter(Boolean);
  const sorted = [...new Set(names)].sort((a, b) => a.localeCompare(b, 'es'));
  const someWithout = (bookings || []).some((b) => getProfessionalName(b) === WITHOUT_PROFESSIONAL);
  return someWithout ? [...sorted.filter((name) => name !== WITHOUT_PROFESSIONAL), WITHOUT_PROFESSIONAL] : sorted;
}
