// Makes an app of the business that is open installable (specs 37 and 50): the page points at the manifest of
// THAT business (its name, its logo, its own address as the start of the app). `app` says which of its two
// apps: `panel` (the panel, spec 37) or `client` (its public pages, spec 50). The link only exists while such a
// page is open, and a page never carries two of them. It also registers the service worker (production).

import { useEffect } from 'react';
import { currentTenantSlug } from '../tenancy/tenant-resolver.js';
import { registerServiceWorker } from './registerServiceWorker.js';

/** The address of the manifest: the panel keeps the one of spec 37, the client app adds `app=client`. */
const manifestHref = (slug, app) => {
  const base = `/api/manifest?tenant=${encodeURIComponent(slug)}`;
  return app === 'client' ? `${base}&app=client` : base;
};

export function useAppManifest(app = 'panel') {
  useEffect(() => {
    const slug = currentTenantSlug();
    if (!slug) return undefined;
    let link = document.head.querySelector('link[rel="manifest"]');
    const created = !link;
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'manifest');
      document.head.appendChild(link);
    }
    link.setAttribute('href', manifestHref(slug, app));
    // The worker is what makes the app installable: it is registered where the manifest is.
    registerServiceWorker();
    return () => {
      if (created) link.remove();
    };
  }, [app]);
}
