# BookingApp Front

Appointment booking web app: a public site with a 3-step booking flow (service → date/time/professional → client details) and a provisional admin panel (dashboard, bookings table, charts, live notifications). It talks to the NestJS API in `BookingApp_Back`.

## Stack

- React 18 + Vite (JavaScript / JSX)
- Tailwind CSS v4 (design tokens in `@theme`, see `src/index.css`)
- Preline UI 5, as single-plugin packages (`@preline/dropdown|datatable|datepicker|select|combobox|overlay`): see [Preline UI](#preline-ui)
- react-router-dom, `@headlessui/react` (dialogs), chart.js + react-chartjs-2, socket.io-client, toastify-js
- Vitest + Testing Library
- Font Awesome and Google Fonts are loaded from CDN in `index.html`

## Scripts

| Command           | What it does                              |
| ----------------- | ----------------------------------------- |
| `npm run dev`     | Vite dev server (http://localhost:5173)   |
| `npm run build`   | Production build into `dist/`             |
| `npm run preview` | Serves the production build locally       |
| `npm test`        | Runs the Vitest suite once                |

## Preline UI

Preline is DOM-driven: React renders the markup and a Preline plugin attaches behavior to it. Everything lives in `src/lib/` and the components that use it:

- **Runtime**: one lazy chunk per plugin (`src/lib/preline.js`), loaded from `@preline/<plugin>/non-auto.mjs` only when a component mounts. The full `preline` package is NOT installed (loading it next to the single-plugin entries would duplicate constructors and global listeners). `autoInit()` is not used: this app mounts Preline markup late (lazy admin chunk, dialogs), so each component owns its instance through `usePrelineInstance` (create on mount, `destroy()` on cleanup, StrictMode-safe).
- **Third-party globals** are loaded before the plugin that needs them: `src/vendor-globals.js` (jQuery + DataTables → `window.$`, `window.DataTable`, datatable only) and `src/vendor-globals-datepicker.js` (`window._` with lodash `merge`/`mergeWith`, datepicker only).
- **Theme**: `src/index.css` imports Preline's `theme.css`, variants and calendar skin BEFORE the project's `@theme` (project tokens win on clashes) and maps Preline's semantic tokens (`--primary`, `--layer`, `--dropdown`, ...) to the gold-on-black palette in a `:root` block. `<html class="dark">` makes Preline's `dark:` classes always apply. Preline's global `* { border-color }` rule is neutralized. `@tailwindcss/forms` is not used.
- **Where it is used**: admin user menu (dropdown), bookings table (datatable: search, sort, pagination), date fields in the booking modal and the admin filter (datepicker), booking time field (select), admin professional filter (combobox, a NEW additive feature), admin mobile drawer (overlay). The booking/confirmation/loading modals stay on Headless UI.
- **DOM ownership rules** (React vs. a plugin that rewrites the DOM): the datepicker input is created imperatively because `destroy()` swaps it for a clone; the select/combobox/datatable are rebuilt when their options/data change; datatable rows are read from the DOM as text (never HTML). Details are in the doc comment of each component.
- **Tests**: jsdom cannot run the plugins, so `src/test/setup.js` makes the loader inert and each suite mocks `src/lib/preline.js` with a fake plugin class to assert the React contract (markup, `data-hs-*` attributes, init/destroy, events).

## Backend URL

Resolved at load time in `src/config/appConfig.js` from `window.location.hostname`:

- `localhost` / `127.0.0.1` → `http://localhost:3000`
- anything else → the site's own origin; `vercel.json` proxies `/api` and `/socket.io` to `https://booking-app-back.vercel.app`, so the browser sees one site and the admin session cookie travels

There is no `.env` configuration. To develop locally, run `BookingApp_Back` on port 3000.

> The production backend only allows CORS (HTTP and Socket.IO) from `https://booking-app-front-peach.vercel.app`. The production domain of this frontend must not change unless the backend is updated too.

## Backend contract

`POST /api/bookings` (30 s timeout), `GET /api/bookings`, `GET /api/bookings/statistics`, `DELETE /api/bookings/:id`, and the Socket.IO event `newBooking`. The contract is pinned by `src/contract/backendContract.test.js` (payload shape vs the backend schema, endpoints, event name) and by the service tests.

User text is HTML-escaped before it is sent (`sanitizeInput`), exactly as the pre-React app did, so records stay compatible. The UI decodes those five entities when displaying (`decodeEntities`).

## Project structure

```
src/
  config/      APP_CONFIG: backend URL, business hours, services, professionals
  core/        apiClient: fetch wrapper with timeout and error mapping
  services/    booking, admin, auth, realtime (socket) and audio services (no React)
  state/       booking flow state (React context + reducer)
  hooks/       useAdminData, useAvailableTimes, useBookingNotifications
  lib/         Preline runtime loader + usePrelineInstance hook
  ui/          toast wrapper
  utils/       sanitize, formatting, schedule, device and admin-stats helpers
  components/  home/, booking/, admin/, auth/, layout/, ui/ (Tailwind utilities in JSX)
  pages/       Home, Login, Admin
  contract/    backend contract tests
  test/        Vitest setup
```

## Routes

| Path     | Page                                   |
| -------- | -------------------------------------- |
| `/`      | Public home + booking modal            |
| `/login` | Admin login                            |
| `/admin` | Admin panel (requires the session flag) |

Legacy URLs `/index.html`, `/login.html` and `/admin.html` redirect to `/`, `/login` and `/admin`.

## Admin authentication

Admins log in with their account email and password (`POST /api/admin/session`, SPEC 20). The backend answers with an `HttpOnly` session cookie that every admin request and the live socket carry; the front never sends an `Authorization` header and never stores a key or a password. Only display flags (`isAdmin`, `adminUser`, `adminRole`) live in `sessionStorage`, per business. The attempt limit is enforced by the backend (SPEC 41: 5 failed attempts per email every 15 minutes, answered with 429 and `Retry-After`); the login page shows its message. The shared admin key (`ADMIN_API_KEY`) no longer exists.

## Deploy (Vercel)

`vercel.json` sets the Vite framework preset and `npm run build` → `dist`. Its rewrites, in order (SPEC 45):

- `/sitemap.xml` → the backend's `GET /api/seo/sitemap.xml`.
- `/`, `/terminos`, `/privacidad` → their prerendered files (`index.html`, `terminos.html`, `privacidad.html`).
- `/api/*` and `/socket.io/*` → the backend.
- Everything else → `/spa.html`, the empty SPA shell, so deep links (`/admin`, `/n/<business>`) are served by the SPA router without the landing markup inside.

Static assets are served by the filesystem before the rewrites.

## SEO

SPEC 45. `npm run build` runs in two steps: `vite build` (the SPA) and a server build that prerenders `/`, `/terminos` and `/privacidad` into real HTML with their title, description, canonical, robots, Open Graph and JSON-LD. The same step writes `dist/spa.html` (the SPA shell) and `dist/robots.txt`. The client still mounts with `createRoot` over the prerendered markup.

Every other route gets its meta from `src/seo/route-meta.js` through `RouteMeta`: the panel, login, sign-up, token pages, `/disponibilidad` and the default business are `noindex`. A business booking page (`/n/<business>`) sets its own title, description and `LocalBusiness` JSON-LD once its brand and catalog load.

The sitemap is built by the backend (`GET /api/seo/sitemap.xml`) from `PUBLIC_APP_URL`. It lists the site pages and only the businesses that can take bookings: active, open, not past the trial quota, with at least one service, and never the default business.

Build-time variables (set them in Vercel):

| Variable                        | Default                  | Use                                                                |
| ------------------------------- | ------------------------ | ------------------------------------------------------------------ |
| `VITE_SITE_URL`                 | `https://www.bookingapp.lat` | Canonical URLs, Open Graph and the `Sitemap:` line of `robots.txt` |
| `VITE_GOOGLE_SITE_VERIFICATION` | none                     | When set, the landing carries `<meta name="google-site-verification">` |

`VITE_SITE_URL` must match the backend's `PUBLIC_APP_URL`. Use the `www` host: the apex `bookingapp.lat` answers 308 to `https://www.bookingapp.lat/`, and a canonical or sitemap URL that redirects wastes Google's crawl.

Manual steps in Google Search Console:

1. Add the property for `https://www.bookingapp.lat` with the "HTML tag" method and copy the `content` value.
2. Set it as `VITE_GOOGLE_SITE_VERIFICATION` in Vercel and redeploy.
3. Press "Verify", then submit `https://www.bookingapp.lat/sitemap.xml` under Sitemaps.

The share image (`public/og/landing-hero.png`, 1200×630) is captured with the local marketing pipeline (`marketing/`, not versioned).
