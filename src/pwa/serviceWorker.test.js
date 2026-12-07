import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');

/** Runs the service worker over a pretended browser and answers the handlers it registered. */
function load({ offline = false, cacheNames = ['offline-v1', 'old-cache', 'api-cache'] } = {}) {
  const handlers = {};
  const store = new Map();
  const cache = {
    addAll: vi.fn(async (urls) => urls.forEach((url) => store.set(url, `page:${url}`))),
    match: vi.fn(async (url) => store.get(url)),
    put: vi.fn(),
  };
  const caches = {
    open: vi.fn(async () => cache),
    match: vi.fn(async (url) => store.get(url)),
    keys: vi.fn(async () => cacheNames),
    delete: vi.fn(async () => true),
  };
  const self = {
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const fetchFn = vi.fn(async () => {
    if (offline) throw new TypeError('offline');
    return 'network';
  });
  // eslint-disable-next-line no-new-func
  new Function('self', 'caches', 'fetch', source)(self, caches, fetchFn);
  return { handlers, caches, cache, self, fetchFn };
}

const event = (init = {}) => {
  const out = { waited: null, answered: undefined, ...init };
  out.waitUntil = (promise) => { out.waited = promise; };
  out.respondWith = vi.fn((promise) => { out.answered = promise; });
  return out;
};

describe('public/sw.js (spec 37)', () => {
  it('keeps only the page without connection when it installs, and takes over at once', async () => {
    const { handlers, caches, cache, self } = load();
    const install = event();
    handlers.install(install);
    await install.waited;
    expect(self.skipWaiting).toHaveBeenCalled();
    expect(caches.open).toHaveBeenCalledWith('offline-v1');
    expect(cache.addAll).toHaveBeenCalledWith(['/offline.html']);
  });

  it('removes every other cache when it activates: nothing from an old version stays on the phone', async () => {
    const { handlers, caches, self } = load();
    const activate = event();
    handlers.activate(activate);
    await activate.waited;
    expect(caches.delete).toHaveBeenCalledWith('old-cache');
    expect(caches.delete).toHaveBeenCalledWith('api-cache');
    expect(caches.delete).not.toHaveBeenCalledWith('offline-v1');
    expect(self.clients.claim).toHaveBeenCalled();
  });

  it('shows the page without connection when the person opens the panel offline', async () => {
    const { handlers } = load({ offline: true });
    // The page was kept when it installed.
    const install = event();
    handlers.install(install);
    await install.waited;
    const fetching = event({ request: { mode: 'navigate', method: 'GET', url: 'https://www.bookingapp.lat/n/sur/admin' } });
    handlers.fetch(fetching);
    expect(fetching.respondWith).toHaveBeenCalledTimes(1);
    expect(await fetching.answered).toBe('page:/offline.html');
  });

  it('lets the network answer a page when there is connection', async () => {
    const { handlers } = load();
    const fetching = event({ request: { mode: 'navigate', method: 'GET', url: 'https://www.bookingapp.lat/n/sur/admin' } });
    handlers.fetch(fetching);
    expect(await fetching.answered).toBe('network');
  });

  it.each([
    ['an API call', { mode: 'cors', method: 'GET', url: 'https://www.bookingapp.lat/api/bookings' }],
    ['an API call that navigates', { mode: 'navigate', method: 'GET', url: 'https://www.bookingapp.lat/api/manifest?tenant=sur' }],
    ['a file of the page', { mode: 'no-cors', method: 'GET', url: 'https://www.bookingapp.lat/assets/app.js' }],
    ['a booking made by a client', { mode: 'cors', method: 'POST', url: 'https://www.bookingapp.lat/api/bookings' }],
  ])('never touches %s: no cache, no answer of its own', (_name, request) => {
    const { handlers, cache } = load();
    const fetching = event({ request });
    handlers.fetch(fetching);
    expect(fetching.respondWith).not.toHaveBeenCalled();
    expect(cache.put).not.toHaveBeenCalled();
  });
});
