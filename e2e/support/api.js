import { request } from '@playwright/test';
import { BACKEND_ORIGIN, DEFAULT_BUSINESS_SLUG, E2E_OWNERS, FAKE_EMAIL_DOMAIN } from './env.js';
import { SEED_WEEKLY } from '../data/seedSchedule.js';

const SESSION_COOKIE = 'admin_session';

/**
 * Opens an admin account session (`POST /api/admin/session`, spec 41) and answers the headers that carry it:
 * the session cookie and, for a business other than the default one, its `X-Tenant`. By default it logs in as
 * the e2e owner of the default business. The login runs in its own request context, so the session only
 * travels where a test passes these headers: a request without them stays anonymous.
 */
export async function adminHeaders({ slug, email, password } = {}) {
  const owner = E2E_OWNERS[slug ?? DEFAULT_BUSINESS_SLUG];
  const tenant = slug && slug !== DEFAULT_BUSINESS_SLUG ? { 'X-Tenant': slug } : {};
  const ctx = await request.newContext({ baseURL: BACKEND_ORIGIN });
  try {
    const login = await ctx.post('/api/admin/session', {
      headers: tenant,
      data: { email: email ?? owner.email, password: password ?? owner.password },
    });
    if (!login.ok()) throw new Error(`Admin login of ${email ?? owner.email} failed -> ${login.status()}`);
    const session = (await ctx.storageState()).cookies.find((cookie) => cookie.name === SESSION_COOKIE);
    if (!session) throw new Error('Admin login answered no session cookie');
    return { Cookie: `${SESSION_COOKIE}=${session.value}`, ...tenant };
  } finally {
    await ctx.dispose();
  }
}

// Playwright's APIResponse exposes no request(): the error names the URL, the status and the body the
// backend answered, which is what tells a failing call apart.
async function json(response) {
  if (!response.ok()) {
    const body = (await response.text().catch(() => '')).slice(0, 300);
    throw new Error(`${response.url()} -> ${response.status()}${body ? `: ${body}` : ''}`);
  }
  return response.json();
}

/** Direct HTTP access to the E2E backend, for verification and cleanup. Call `dispose()` when done. */
export async function createApi() {
  const ctx = await request.newContext({ baseURL: BACKEND_ORIGIN });
  // The session of the e2e owner of the default business; `ctx` itself keeps no cookie.
  const AUTH = await adminHeaders();
  const api = {
    ctx,
    auth: AUTH,
    adminCatalog: async () => json(await ctx.get('/api/admin/catalog', { headers: AUTH })),
    // `startIntervalMinutes` left out: the backend keeps the stored one (SPEC 05).
    saveSchedule: async (weekly, startIntervalMinutes) => json(await ctx.put('/api/admin/schedule', {
      headers: AUTH,
      data: startIntervalMinutes === undefined ? { weekly } : { weekly, startIntervalMinutes },
    })),
    availability: async (date, serviceId) => json(await ctx.get('/api/availability', {
      params: { date, serviceIds: serviceId },
    })),
    bookings: async () => json(await ctx.get('/api/bookings', { headers: AUTH })),
    // The ids of the latest bookings: what the panel polls (there is no live socket in a
    // serverless deployment).
    recentBookingIds: async () => json(await ctx.get('/api/bookings/ids', { headers: AUTH })),
    booking: async (id) => json(await ctx.get(`/api/bookings/${id}`, { headers: AUTH })),
    // Public routes, no session. The cancel helpers return the raw response so a test can assert the status.
    getCancellation: (token) => ctx.get(`/api/bookings/cancel/${token}`),
    cancelByToken: (token) => ctx.post(`/api/bookings/cancel/${token}`),
    branding: async () => json(await ctx.get(`/api/branding`)),
    saveBranding: async (data) => json(await ctx.put(`/api/admin/branding`, { headers: AUTH, data })),
    deleteLogo: async () => json(await ctx.delete(`/api/admin/branding/logo`, { headers: AUTH })),

    /** Books through the public API. Returns the created booking plus its one-time `cancelToken`. */
    createBooking: async ({ client, date, time, serviceId = 'consulta-inicial', professionalId = 'alex-garcia' }) => json(
      await ctx.post('/api/bookings', {
        data: {
          client,
          date,
          time,
          services: [{ id: serviceId }],
          professional: { id: professionalId, name: 'ignored: the server takes it from the catalog' },
        },
      }),
    ),
    dispose: () => ctx.dispose(),

    // Refuses to continue unless this is the seeded throwaway database: every booking must be fake.
    async assertThrowawayDatabase() {
      const catalog = await api.adminCatalog();
      if (!catalog.professionals.some((p) => p.id === 'alex-garcia')) throw new Error('Database was not seeded');
      const foreign = (await api.bookings()).filter((b) => !isFake(b));
      if (foreign.length > 0) throw new Error('Database holds non-E2E bookings: refusing to run');
    },

    /** Resets only branding; the collection is global to the throwaway database. */
    async resetBranding() {
      await api.saveBranding({
        businessName: null,
        colors: { accent: '#f62039', background: '#f9f2f2', text: '#111111', button: '#295294' },
      });
      await api.deleteLogo();
      await ctx.delete(`/api/admin/branding/hero-image`, { headers: AUTH });
      await ctx.put(`/api/admin/branding/home-texts`, { headers: AUTH, data: {} });
    },

    // Removes the bookings of this suite (and of earlier aborted runs) and restores the global config.
    async cleanup({ serviceId, professionalId } = {}) {
      for (const booking of (await api.bookings()).filter(isFake)) {
        await ctx.delete(`/api/bookings/${booking._id}`, { headers: AUTH });
      }
      await api.saveSchedule(SEED_WEEKLY, 30); // seed hours AND the 30-minute start interval
      if (serviceId) await ctx.delete(`/api/admin/services/${serviceId}`, { headers: AUTH });
      if (professionalId) await ctx.delete(`/api/admin/professionals/${professionalId}`, { headers: AUTH });
    },
  };
  return api;
}

const isFake = (booking) => String(booking.client?.email).endsWith(`@${FAKE_EMAIL_DOMAIN}`);
