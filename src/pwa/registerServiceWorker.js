// Registers the service worker of the panel (spec 37): only in production, only where the browser has them,
// and a failure never reaches the person (the panel works the same, it just cannot be installed).

export async function registerServiceWorker({
  production = import.meta.env.PROD,
  serviceWorker = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined,
} = {}) {
  if (!production || !serviceWorker) return undefined;
  try {
    await serviceWorker.register('/sw.js');
  } catch {
    // Private mode or a blocked worker: nothing to tell.
  }
  return undefined;
}
