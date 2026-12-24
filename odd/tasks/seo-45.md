# SEO: per-page meta, prerendered landing and business sitemap (SPEC 45)
Objective: implement `specs/45-seo-meta-sitemap-prerender.md` in BookingApp_Back and BookingApp_Front. Branch `spec-45-seo-meta-sitemap-prerender` in both repos (from origin/master: front da290a3, back 6aabd64), no upstream.
Delivery: the owner asked to run every step to the end; no commits unless asked (AutoCommitSteps false). Runners: back `npm test`, `npm run test:int`, `npm run build`; front `npx vitest run`, `npm run build`, Playwright e2e.

## Specs

The spec file is the source of truth; read it whole. Step numbers below are its "Implementation plan" steps.

- S1 — Back domain: `isIndexable(facts)` and `sitemapXml(baseUrl, paths)` (spec step 1).
- S2 — Back use case, adapter, `GET /api/seo/sitemap.xml`, tenant-middleware exclusion, `seo` in MIGRATED_MODULES and RESULT_MODULES, 503 without `PUBLIC_APP_URL` (spec step 2).
- S3 — Front `site-url.js`, `metaForPath`, `usePageMeta`, `RouteMeta` (spec step 3).
- S4 — Front business page meta + `LocalBusiness`, `TenantLayout` errors noindex (spec step 4).
- S5 — Front visible line `Sistema de reservas y agenda de turnos online`, neutral `index.html` meta and `lang="es-UY"`, `public/og/landing-hero.png` 1200×630 (spec step 5).
- S6 — Front SSR-safe guards in `appConfig.js`, `usePrefersReducedMotion`, `useInView`, `TiltCard`, `FlapBoard` (spec step 6).
- S7 — Front prerender: `src/prerender/entry.jsx`, `scripts/prerender.mjs`, two-step build, `spa.html`, `robots.txt`, optional verification meta (spec step 7).
- S8 — `vercel.json` rewrites, README SEO section, closing checks (spec step 8).

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1–S2 | delegated (back worker) + inline | done | back uncommitted; seo unit 21/21, int 4/4 (test:int 312/312), architecture 19/19, npm test 2717/2717 (1 known per-IP rate-limit flake on run 1, passes alone), build ok, eslint src/seo ok; parent added `seo` to src/architecture/result-modules.ts (outside the worker surface) |
| T2 | S3–S7 | delegated (front worker) | done | front uncommitted; focused 422/422, full vitest 1681 passed / 5 skipped, build ok (parent re-ran: index/terminos titles, canonical, robots, og:image, 1 JSON-LD block, spa.html neutral, robots.txt per spec); OG capture 1200×630 real |
| T3 | S8 | inline | done | vercel.json + README SEO section; vercel-rewrites.test.js; closing: vitest 1684 passed / 5 skipped / 1 load flake (BookingModal "sends ONE request", passes alone 51/51, file untouched), build ok (canonical https://www.bookingapp.lat/, robots Sitemap www), e2e multi-tenant/admin-accounts/business-signup/public-availability 22/22, verifier S1–S8 pass |

Route evidence: writer trigger (a) parallelism — back (T1) and front (T2) are independent units in disjoint repositories, each long; the contract between them is fixed by the spec (path `/api/seo/sitemap.xml`, rewrite target). T3 depends on both and stays inline.
Risk: item 5 (delivery: build script and vercel.json rewrites) and item 3 (new public route) → one independent verifier at the end.

## Log

- L1 (2026-12-24, owner): "Debemos mejorar las etiquetas meta SEO. Las búsquedas en el navegador Cuando coloquen reservas Opción de reservas Agenda de turnos. se pueda listar nuestra aplicación entre las primeras de Google"
- L2 (2026-12-24): spec 45 approved; `/spec-impl 45-seo-meta-sitemap-prerender`. Branches created in both repos. The owner's own `.gitignore` edit in the back (`.atl/`) travels uncommitted and stays out of this work.
- L3 (2026-12-24): T1 back done. Deviations accepted: third port `ServiceCounter` (counts `CatalogService.getCatalog().services`); `SiteUrlMissing` uses DomainError kind `unavailable`, which the existing filter already maps to 503 (filter code unchanged, pinned by a filter test); an unreadable trial counts as blocked (sitemap fails closed); headers set via `@Res({passthrough:true})` only on success so a 503 is never cached as XML. Open for the verifier: one business whose access gate throws aborts the whole sitemap (500) instead of skipping that business.
- L4 (2026-12-24): verifier: S1–S8 pass, no blockers. One correction batch (parent, inline): A1 stale canonical/description/JSON-LD after client navigation to a noindex route → `null` now removes the tag in `usePageMeta` and NOINDEX sets description/canonical/jsonLd to null (RED: `RouteMeta.navigation.test.jsx` 2 failing → GREEN); A4 `curl -sI https://bookingapp.lat/` → 308 to `https://www.bookingapp.lat/`, so DEFAULT_SITE_URL, README, prerender comment and the spec use the www host (RED `route-meta.test.js` default test → GREEN). Added `vercel-rewrites.test.js` pinning the rewrite order. A2 (one failing business makes the sitemap 500) kept: infrastructure failures are 500 by project rule and a 500 is not cached. Production env needed: `PUBLIC_APP_URL=https://www.bookingapp.lat` in the backend.
- L5 (2026-12-24): all tasks done; nothing committed (AutoCommitSteps false). Next: owner reviews; on request mark the spec Implementado, commit and open PRs in both repos. Live checks pending after deploy: `curl -sI https://www.bookingapp.lat/sitemap.xml`, `curl -s https://www.bookingapp.lat/n/<slug>/admin | grep -c "Sistema de reservas"` (expect 0).
