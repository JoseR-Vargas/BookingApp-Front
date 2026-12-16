# Password reset and input validation (SPEC 42)
Objective: implement `specs/42-password-reset-and-input-validation.md` in BookingApp_Back and BookingApp_Front.
Branches: `spec-42-password-reset-validation` in both repos (from origin/master). Delivery: work-unit commits authorized by the owner (2026-12-15); push/PR are the owner's. Runners: back `npm test`, `npx jest --config jest.int.config.js --runInBand --forceExit` (Docker Mongo :27018), `npm run build`; front `npx vitest run`, `npm run build`, `npx playwright test`.

## Specs

The spec file is the source of truth (Scope, Data model, Implementation plan, Acceptance criteria). Numbered by its implementation plan:

- S1: Back validation base: `zod` dependency, `parseInput(schema, input)` → 400 `{ statusCode: 400, message: 'Datos inválidos.', fields }`, strict objects (unknown keys dropped, never an object where a string goes), `mongoose.set('sanitizeFilter', true)`, bookings 500 answers `Error interno. Probá de nuevo en unos minutos.` and logs the detail.
- S2: Public doors validated: `POST /api/bookings`, `POST /api/bookings/availability`, cancel-by-token routes, `GET /api/availability`, `GET /api/public-availability`; caps name 1–80, email ≤254, phone ≤30, notes ≤500, date `YYYY-MM-DD`, time `HH:MM`, ObjectId ids.
- S3: Login and signup doors validated: `POST /api/admin/session`, `POST /api/owner/session`, `POST /api/signup`, resend verification, `GET /api/signup/verify`; SPEC 41 limits/429/503 tests keep passing.
- S4: Password reset: `POST /api/admin/password/forgot` (always 202, same body, mail sent outside the response, 3 per normalized email per hour, scope `password-forgot`, 429 + Retry-After) and `POST /api/admin/password/reset` (200 / 400 messages from the spec; reuses `rotate-admin-password`, revokes sessions, no session opened); collection `admin_password_resets` (tenant plugin, `tokenHash` SHA-256 unique, TTL `expiresAt` 30 min, `usedAt`); new request invalidates earlier tokens; mail subject `Cambiá tu contraseña de BookingApp` with link `<url pública del negocio>/n/<slug>/restablecer?token=<token>`.
- S5: Front: `¿Olvidaste tu contraseña?` on the login, pages `recuperar` and `restablecer` (with and without slug), booking form caps (maxLength + zod), token never stored.
- S6: E2E: forgot from the login shows the 202 message; a 501-char note cannot be sent from the UI.
- S7: All suites, builds, full e2e; back `docs/` updated.

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1–S4 | delegated (back worker) | done | back 1b1ff51; unit 2666, int 306, build ok |
| T2 | S5 | delegated (front worker) + inline fix | done | front 6aedb8b (owner commit) + 0a1933e (escaped-length caps, iCloud copies removed); 1576 passed, 8 load timeouts green alone |
| T3 | S6 | inline | done | front 0155de3; password-reset e2e 4/4 |
| T4 | S7 | inline | done | full e2e 94 passed, 1 known failure (admin-accounts:72, Select layout), 3 serial not run; back unit 2666-2667 (load flakes pass alone), int 306+, builds ok |

Route evidence: writer trigger (a) parallelism — back and front are independent units in disjoint repositories, each long; the contract between them is fixed by the spec (paths, bodies, messages).

## Log

- L1 (2026-12-15, owner, verbatim): "Sí, de corrido y con commits (Recommended)" — answer to "La spec 42 está Aprobada. ¿Arranco /spec-impl 42 ahora?"
- L2 (2026-12-15): both workers hit the account rate limit; repos moved out of iCloud to ~/Projects/Apps-en-desarrollo (owner decision) and workers resumed there.
- L3 (2026-12-15): implementation decisions recorded in the spec: ids `[A-Za-z0-9_-]{1,100}` (catalog ids are slugs), default-business link `/restablecer`, `trusted()` around code-written operators under `sanitizeFilter`, front caps measured on the escaped text.
- L4 (2026-12-16): independent verifier: S1–S5 met, no blockers (10 concurrent claims → exactly 1 wins; other-business token not found; sanitizeFilter audit found no missed operator). Follow-ups applied: front email requires a dot like the backend (d65d33f); probes added as regression tests (back 85a3b35). Open follow-ups: forgot timing awaits 2 DB writes for existing accounts; two concurrent forgot requests can leave two live links; 39 tracked iCloud copies in back are removed by branch chore/remove-icloud-duplicates (b50dd08).
