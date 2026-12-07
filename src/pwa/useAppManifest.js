// Makes the panel of the business that is open installable (spec 37): the page points at the manifest of THAT
// business (its name, its logo, its own address as the start of the app). The link only exists while the panel
// is open, so no other page of the site is offered as an app. It also registers the service worker (production).

import { useEffect } from 'react';
import { currentTenantSlug } from '../tenancy/tenant-resolver.js';
import { registerServiceWorker } from './registerServiceWorker.js';

export function useAppManifest() {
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
    link.setAttribute('href', `/api/manifest?tenant=${encodeURIComponent(slug)}`);
    // The worker is what makes the app installable: it is registered where the manifest is, only in the panel.
    registerServiceWorker();
    return () => {
      if (created) link.remove();
    };
  }, []);
}
