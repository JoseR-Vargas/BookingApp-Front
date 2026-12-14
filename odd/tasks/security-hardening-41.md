# Security hardening (SPEC 41)
Objective: implement `specs/41-security-hardening-payments-and-login.md` in BookingApp_Back and BookingApp_Front.
Branches: `spec-41-security-hardening` in both repos (from origin/master). Delivery: work-unit commits, owner authorized commits (2026-12-14); push/PR are the owner's. Runners: back `npm test` (jest), `npm run test:int`, `npm run build`; front `npm test` (vitest), `npm run build`, `npm run e2e` (playwright).

## Specs

The spec file is the source of truth: `specs/41-security-hardening-payments-and-login.md` (Scope, Data model, Implementation plan, Acceptance criteria). Numbered here by its implementation plan:

- S1: Fake checkout only when `PAYMENT_GATEWAY=fake` and `NODE_ENV` is not `production`; tenant from the session, never from the body; production startup warning `PAYMENT_GATEWAY is not "mercadopago" in production: paid plans cannot be charged`.
- S2: Real client IP behind the front proxy, verified on a preview deploy, then `clientIp(request)`. "Si no se puede obtener la IP real, la spec se detiene y vuelve al dueño antes de seguir con los límites por IP."
- S3: `MongoRateLimiter` on collection `rate_limits` (TTL on `expiresAt`, atomic `$inc` upsert, fixed window); async `RateLimiter` port with `retryAfter`; public, signup, platform-owner login limiters wired to it; Mongo failure: logins 503, public endpoints pass with a log.
- S4: Admin login `POST /api/admin/session`: 5 failed attempts per normalized email per 15 min; 20 attempts per IP per 15 min; 429 + `Retry-After` + `Demasiados intentos. Probá de nuevo en unos minutos.`, same answer whether the email exists.
- S5: Backend without `ADMIN_API_KEY`: `AdminAuthGuard` session-only; remove `EnvAdminCredentials`, `ADMIN_KEY_DISABLED_TENANTS`, actor `kind: 'key'`, socket.io key path, admin-cli mention; Bearer on admin routes → 401; backend tests migrated to a shared account+session helper.
- S6: Front without the key: `authService` email+password only, no `adminKey` in storage, no `Authorization` in `adminService`, login asks an email (`type="email"`), client lockout removed, shows the backend 429 message; unit tests and `src/contract/backendContract.test.js` updated.
- S7: E2E without the key: `e2e/support/api.js`, `env.js` and the specs log in with an account created by `scripts/admin-cli.ts create`; full e2e suite green.
- S8: Docs/README/.env examples without the two variables; grep clean; all suites and builds green.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1 | delegated (back worker) | pending | |
| T2 | S2 | — | blocked: needs a Vercel preview deploy (remote operation not authorized) | |
| T3 | S3 | delegated (back worker) | pending | |
| T4 | S4 (per-email part) | delegated (back worker) | pending | |
| T4b | S4 (per-IP part) | — | blocked on T2 | |
| T5 | S5 | delegated (back worker) | pending | |
| T6 | S6 | delegated (front worker, parallel with back: disjoint repo) | pending | |
| T7 | S7 | delegated (after T5 and T6) | pending | |
| T8 | S8 | inline | pending | |

Route evidence: writer trigger (a) parallelism — back (T1, T3-T5) and front (T6) are independent units in disjoint repositories, each long; plus the long-session context backstop of the parent.

## Log

- L1 (2026-12-14, owner, verbatim): "PAYMENT_GATEWAY esta en prod / 2 olvidate de eto, andie se vca a enterar / /spec-impl 41-security-hardening-payments-and-login. / dale termina toda la implementacion no me preguntes nada, comitea los cambios cuando este bien todo, me voy a ir a dormir y dejame explicaod que hiciste y mañlana lo leo a primera hora. no te frenes"
- L2: Vercel docs (https://vercel.com/docs/headers/request-headers): "we currently overwrite the X-Forwarded-For header and do not forward external IPs". Behind the front's rewrite proxy the backend may see Vercel's address. Verifying needs a preview deploy, not authorized → T2/T4b blocked per the spec's own stop rule; everything else proceeds.
- L3: Owner reports `PAYMENT_GATEWAY` is set in production (value assumed `mercadopago`; the last acceptance criterion still needs the owner to remove `ADMIN_API_KEY` from Vercel).
