// ===== LAYOUT DE UN NEGOCIO (/n/:slug) =====
// Gives the pages below it their business and, before showing them, checks that the business
// exists: an unknown or suspended slug gets a clear notice and a link to the front page, never a
// blank screen.

import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { apiClient } from '../core/apiClient.js';
import { parseTenantPath } from './tenant-resolver.js';
import { useBranding } from '../state/brandingState.jsx';
import { TenantProvider } from './tenant-context.jsx';
import usePageMeta from '../seo/usePageMeta.js';

const UNAVAILABLE = {
  404: 'No encontramos este negocio. Revisa el enlace.',
  403: 'Este negocio no está disponible en este momento.',
};

// A business that does not answer (suspended, trial over, plan not paid) hides its public pages, but
// not its login or its panel: without them its owner could not get in to pay (spec 32). Recovering
// the password belongs to the login too (spec 42), and so does accepting the invitation of a business
// created by the owner of the platform, which stays closed to the public until then (spec 51).
const OWNER_PAGES = /^\/n\/[^/]+\/(admin|login|asistente|recuperar|restablecer|activar)(\/|$)/;

// A business that cannot be shown is kept out of Google (SPEC 45).
const ERROR_PAGE_META = { robots: 'noindex' };

export default function TenantLayout() {
  const { slug: raw } = useParams();
  const { pathname } = useLocation();
  const slug = parseTenantPath(`/n/${raw}`);
  const { slug: brandSlug, refresh } = useBranding();
  const [problem, setProblem] = useState(slug ? null : UNAVAILABLE[404]);

  useEffect(() => {
    if (!slug) return undefined;
    let cancelled = false;
    setProblem(null);
    apiClient.get('/api/branding').catch((error) => {
      if (!cancelled && error && UNAVAILABLE[error.status]) setProblem(UNAVAILABLE[error.status]);
    });
    return () => { cancelled = true; };
  }, [slug]);

  // The brand was loaded for the first page: entering a business from another one loads its own.
  useEffect(() => {
    if (slug && brandSlug !== slug) refresh();
  }, [slug, brandSlug, refresh]);

  const showsProblem = Boolean(problem) && !OWNER_PAGES.test(pathname);
  usePageMeta(showsProblem ? ERROR_PAGE_META : null);

  if (showsProblem) {
    return (
      <main className="mx-auto max-w-md p-8 text-center">
        <h1 className="mb-2 text-xl font-bold">{problem}</h1>
        <Link to="/" className="text-accent">Ir a la portada</Link>
      </main>
    );
  }
  return (
    <TenantProvider slug={slug}>
      <Outlet />
    </TenantProvider>
  );
}
