# Landing: real screens, a day of agenda, trial timeline and plans table (SPEC 39)
Objective: implement `specs/39-landing-screens-day-and-plans.md`. Branch `spec-39-landing-screens-day-and-plans` (from master 140eaf4). Delivery: owner reviews; `specs/.spec-config.yml` has `AutoCommitSteps: false`, so nothing is committed without the owner asking.
Runners: `npm test` (vitest), `npm run build`, `npm run shots` (Playwright marketing config), Playwright for the 375/1366 px check.

## Specs

The spec file is the source of truth (Scope, Data model, Implementation plan, Acceptance criteria). Numbered by its implementation plan:

- S1: Screenshots: mobile project (390 × 844, `deviceScaleFactor: 2`) in `playwright.marketing.config.js`; booking steps 02, 03 and 05 captured on mobile; five screenshots converted to WebP 1x and 2x in `public/landing/`.
- S2: `DeviceFrame.jsx` (phone and desktop, CSS and tokens only) and `ScreenImage.jsx` (`srcset`, fixed sizes, lazy).
- S3: `HowItWorks.jsx`, `id="como-funciona"`, tabs "Tu cliente" (3 phone screens) and "Vos" (2 desktop screens), `role="tablist"`, arrow keys; the header link "Cómo funciona" goes there.
- S4: `AgendaDay.jsx` with `AGENDA_DAY` replaces "Qué incluye"; every current feature once; "La palabra "WhatsApp" no aparece en la portada."
- S5: `TrialTimeline.jsx` with `TRIAL_STEPS` (Día 1, Día 21, Día 22) inside `data-testid="trial-terms"`.
- S6: `PlansTable.jsx` replaces the plan boxes: price, profesionales, locales, reservas al mes, página pública, recordatorios; "Incluido" / "No incluido"; no horizontal scroll at 375 px; buttons keep `/empezar?plan=pro|negocio` and their `aria-label`.
- S7: `npm test` and `npm run build` green; review at 375 px and 1366 px, keyboard, screen reader on the table. "Todos los tests existentes de `SaasSite.test.jsx` pasan sin cambiar lo que comprueban."

## Tasks

| ID | Specs | Route | Status | Evidence |
|---|---|---|---|---|
| T1 | S1 | inline | done | mobile project + `capturas de celular @mobile` (1 passed, 780×1688 PNGs); `marketing/landing-webp.mjs` → 10 WebP, 452 KB total |
| T2 | S2 | inline | done | `ScreenImage.test.jsx` RED (missing module) → GREEN |
| T3 | S3 | inline | done | `HowItWorks.test.jsx` RED → GREEN (click, arrows with wrap, roving tabindex); header link `#como-funciona` |
| T4 | S4 | inline | done | `AgendaDay.test.jsx` RED → GREEN (5 features once, no WhatsApp); page-wide no-WhatsApp test |
| T5 | S5 | inline | done | `TrialTimeline.test.jsx` RED → GREEN; `SaasSite.test.jsx` trial test unchanged and green |
| T6 | S6 | inline | done | `PlansTable.test.jsx` RED → GREEN; `SaasSite.test.jsx` unchanged (git diff empty) and green |
| T7 | S7 | inline | done | vitest 1618 passed / 5 skipped; build ok; Playwright 375 px: table 343 px, no sideways scroll; 1366 px ok; ArrowRight moves focus to "Vos" (2 images); table aria snapshot: caption, columnheaders, rowheaders, "Incluido" cells |

Route evidence: no writer trigger (one front repository, sequential units that share `SaasSite.jsx`).

## Log

- L1 (2026-12-18, owner, verbatim): "@caveman dale terminala entonces" (after asking what spec 39 contains; earlier plan: "Paso 3: /spec-impl de la spec 39").
- L2: `marketing/capture.spec.js` imports `ADMIN_KEY`, removed by spec 41, and books on `/` (now the product site; booking lives on `/n/principal`). The import must go for the file to load; the admin part moves to an account session. No `cwebp`/`sharp`/PIL on the machine: WebP is encoded with Playwright's Chromium (canvas), no new dependency.
- L3: the existing header test expects `#demo` for "Cómo funciona"; the spec moves it to `#como-funciona` (the header's own comment says "until the section of SPEC 39 exists"). That test in `SaasSite.landing.test.jsx` changes by the spec; `SaasSite.test.jsx` keeps its assertions.
- L4 (2026-12-18): RED observed for every new unit test (6 component files, landing content, 2 header tests updated by the spec, 5 page tests) before the implementation; GREEN 100/100 in landing and site tests.
- L5 (2026-12-18): at 375 px the page scrolls 16 px sideways because of the glow span of `TiltCard.jsx:62` (SPEC 40, `absolute -inset-8`), not of this spec; the plans table itself fits (343 px). Follow-up for the owner, not changed here.
- L6 (2026-12-18): not run: the desktop test of `marketing/capture.spec.js` (its admin login moved from the removed `ADMIN_KEY` to the e2e owner's session cookie; the desktop PNGs used here already existed). ESLint has no flat config in this repo, so it was not run. Engram mirror pending: the Engram project is ambiguous from the home directory.
