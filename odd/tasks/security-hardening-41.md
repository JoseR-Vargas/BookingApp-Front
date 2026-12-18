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
| T1 | S1 | delegated (back worker) | done | back 1f60b7b; verifier pass |
| T2 | S2 | inline | done | preview probe 2026-12-17 (see L7); back e76fb23 `clientIp(request)` in owner, signup and public limits; unit 2677/2677, int 308/308 |
| T3 | S3 | delegated (back worker) | done | back 1f60b7b; int 297/297; verifier pass with follow-ups |
| T4 | S4 (per-email part) | delegated + inline fix | done | back 1f60b7b + ae9d4e1 (verifier blocker: concurrent bypass; reserve+refund; probe RED 16>5 → GREEN 8/8) |
| T4b | S4 (per-IP part) | inline | done | back ef78096: 20/IP/15 min before the email limit, RED 5 failing → GREEN 18/18; `ADMIN_LOGIN_IP_LIMIT_MAX` for the e2e (front e2e/support/env.js); full e2e 98/98 |
| T5 | S5 | delegated (back worker) | done | back 1f60b7b; unit 2559/2559; verifier pass |
| T6 | S6 | delegated (front worker) | done | front bfd2b2d (committed by the owner on the spec-40 branch, merged in #51); vitest 1386 passed |
| T7 | S7 | delegated (e2e worker) + inline | done | full run 2026-12-17 vs front e0de7c6 + back 26cf067: 98/98 passed; earlier: last full run vs 1f60b7b: 85 passed, 3 failed (1 layout caused by the extra owner row, 2 'Empezar' link fixed inline), 6 not run; full run vs ae9d4e1 could not start (host load ~150-300, webServer timeout) |
| T8 | S8 | inline | done (front) | README, comments, dead session.schema removed; touched tests 296 passed |

Route evidence: writer trigger (a) parallelism — back (T1, T3-T5) and front (T6) are independent units in disjoint repositories, each long; plus the long-session context backstop of the parent.

## Log

- L1 (2026-12-14, owner, verbatim): "PAYMENT_GATEWAY esta en prod / 2 olvidate de eto, andie se vca a enterar / /spec-impl 41-security-hardening-payments-and-login. / dale termina toda la implementacion no me preguntes nada, comitea los cambios cuando este bien todo, me voy a ir a dormir y dejame explicaod que hiciste y mañlana lo leo a primera hora. no te frenes"
- L2: Vercel docs (https://vercel.com/docs/headers/request-headers): "we currently overwrite the X-Forwarded-For header and do not forward external IPs". Behind the front's rewrite proxy the backend may see Vercel's address. Verifying needs a preview deploy, not authorized → T2/T4b blocked per the spec's own stop rule; everything else proceeds.
- L3: Owner reports `PAYMENT_GATEWAY` is set in production (value assumed `mercadopago`; the last acceptance criterion still needs the owner to remove `ADMIN_API_KEY` from Vercel).
- L4 (2026-12-14): independent verifier on back 1f60b7b: S1 pass, S3 pass (follow-ups: resend-verification 500 instead of 503 on Mongo down; flaky tests under load), S4 FAIL (check-then-act race), S5 pass. Fixed in ae9d4e1 (RefundableRateLimiter: reserve with tryConsume, refund on non-failure); recheck = concurrency probe RED on the old controller (16 > 5) and GREEN with the fix.
- L5 (2026-12-14, owner): "te autorizo la cli de vercel" — the CLI is not installed or logged in on this machine; login is OAuth in a browser.
- L6 (2026-12-15): open items: T2/T4b (client IP), full e2e rerun on an idle machine, admin-accounts:72 layout (Preline Select does not flip upward at 720px with 4 users; product follow-up), owner removes ADMIN_API_KEY from Vercel.
- L7 (2026-12-17): owner ran `npx vercel login`. Temporary header probe deployed as previews of booking-app-back and booking-app-front (front rewrite `/api` → back preview, like production). Straight and through the rewrite, X-Forwarded-For, X-Real-IP and X-Vercel-Forwarded-For carried only the visitor's address (179.26.77.0); spoofed X-Forwarded-For 1.2.3.4 and X-Real-IP 5.6.7.8 were overwritten. With `trust proxy = 1`, `request.ip` is the visitor. `vercel curl` added an automation protection-bypass secret to both projects: revoked (0 left). Probe source deleted; removing the 3 probe deployments awaits the owner's approval.
- L8 (2026-12-17): first full e2e with the per-IP limit: 15 failed with `Admin login ... failed -> 429` (the suite logs in from one IP). Fixed with `ADMIN_LOGIN_IP_LIMIT_MAX`, same pattern as `OWNER_LOGIN_LIMIT_MAX`; rerun 98/98.
- L9 (2026-12-17, owner, verbatim): "ADMIN_LOGIN_IP_LIMIT_MAX y OWNER_LOGIN_LIMIT_MAX estas 2 deben de quedar igual". Both overrides stay readable in every environment; the reviewers' and verifier's advisory (a stray production value weakens the limit) is accepted as is. Note: the native review lineage review-96da987a183aa08a stayed at collect: the OpenCode reviewer tasks were interrupted or failed (provider_failed) three times; the valid finding (trust proxy not pinned) was fixed in back ffd0b12.
- L10 (2026-12-17): with the owner's approval the 3 probe deployments were removed from Vercel; the native review lineage review-96da987a183aa08a was released (`review abandon`, operator_disposition) at the owner's choice.
