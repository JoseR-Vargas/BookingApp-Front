# SPEC 45 — SEO: meta por página, portada prerenderizada y sitemap de negocios

> **Status:** Implementado (2026-12-24)
> **Depends on:** SPEC 18, SPEC 19, SPEC 38
> **Date:** 2026-12-24
> **Objective:** Que Google y quien comparta un enlace reciban, sin depender de JavaScript, el título, la descripción y el contenido real de la portada, y que cada negocio que puede recibir reservas aparezca en un sitemap con su propia meta y sus datos de negocio local.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-24): "Debemos mejorar las etiquetas meta SEO. Las búsquedas en el navegador Cuando coloquen reservas Opción de reservas Agenda de turnos. se pueda listar nuestra aplicación entre las primeras de Google".

Estado actual:

- `index.html` es el mismo HTML para todas las rutas y solo trae `<title>BookingApp</title>`. No hay `description`, Open Graph, `canonical` ni `robots`, y ninguna página cambia el título.
- No existen `robots.txt` ni `sitemap.xml`.
- La app es una SPA que se renderiza solo en el navegador (Vite + React 18), y `vercel.json` reescribe toda ruta a `/index.html`. Google ejecuta JavaScript tarde y peor que el HTML; WhatsApp, Facebook y la mayoría de los crawlers no lo ejecutan.

**Expectativa honesta:** esta spec deja la base técnica correcta (HTML real, meta, datos estructurados, sitemap). El puesto en Google para "reservas" o "agenda de turnos" depende además del dominio, el contenido y los enlaces externos, y tarda meses. Ninguna spec puede garantizar los primeros lugares.

Decisiones cerradas con el dueño (2026-12-24):

- **Dominio:** la URL canónica sale de una variable de entorno, y en producción vale `https://www.bookingapp.lat`.
- **Qué se indexa:** la portada, `/terminos`, `/privacidad` y la página de reservas de cada negocio (`/n/<negocio>`). Todo lo demás lleva `noindex`.
- **Mercado:** Uruguay, en español (`es-UY`).
- **Contenido sin JavaScript:** la portada y las legales se prerenderizan en el build.
- **Search Console:** se verifica con una variable de entorno.
- **Sitemap:** dinámico, lo arma el backend.
- **Texto visible:** se agrega una línea con las frases que la gente busca arriba del título de la portada.
- **Imagen al compartir:** una captura del hero de 1200×630.
- **Página de cada negocio:** título, description y JSON-LD `LocalBusiness`.
- **Negocios que no pueden recibir reservas:** `noindex` y fuera del sitemap.
- **El negocio por defecto (`principal`):** queda fuera de Google.

## Scope

**Dentro:**

**Backend (módulo nuevo `seo`, hexagonal desde el día uno):**

- `GET /api/seo/sitemap.xml`, público y sin negocio.
  - Responde XML (`Content-Type: application/xml; charset=utf-8`) con `Cache-Control: public, max-age=3600, s-maxage=3600`.
  - Lista `/`, `/terminos`, `/privacidad` y `/n/<slug>` de cada negocio indexable. Todas las URLs son absolutas, con la base de `PUBLIC_APP_URL`. No lleva `lastmod`.
- **Un negocio es indexable** si cumple todo esto (regla pura en el dominio):
  - `status === 'active'` (no suspendido).
  - No es el negocio por defecto (`isDefault === false`).
  - El control de acceso lo deja abierto (`TenantAccessGate.isOpen`, la misma regla del middleware: correo verificado, prueba vigente o suscripción activa, plan elegido si se pide tarjeta).
  - No llegó al tope de la prueba (`trialStatusOf(...).blocked === false`).
  - Tiene al menos un servicio en el catálogo.
- **Recorrido de los negocios:** se reusa `TenantDirectory.list()` y se evalúa cada negocio dentro de su propio `scope.run`, con el mismo patrón que `reminders-scheduler.ts`. El acceso y el catálogo se leen dentro del alcance del negocio.
- La ruta se excluye del `TenantMiddleware` en `tenancy.module.ts`, con y sin el prefijo `api/`, como `api/plans`.
- **Sin `PUBLIC_APP_URL` válida**, el caso de uso devuelve un error de dominio (`SiteUrlMissing`) que el filtro traduce a 503. No se arma un sitemap con URLs relativas.
- `seo` se agrega a `MIGRATED_MODULES` y a `RESULT_MODULES` (`src/architecture/migrated-modules.ts`), así que cumple las reglas de capas y de `Result` desde el primer commit.

**Frontend: meta por ruta:**

- `src/seo/site-url.js`: `SITE_URL` sale de `import.meta.env.VITE_SITE_URL`, sin barra final. Si no está definida, vale `https://www.bookingapp.lat`.
- `src/seo/route-meta.js`, función pura `metaForPath(pathname)`. Devuelve `{ title, description, canonical, robots }`:
  - `/`, `/terminos`, `/privacidad`: título y description propios (ver Data model), `canonical` absoluto y `robots: 'index, follow'`.
  - `/n/<slug>`: la completa la página del negocio (ver más abajo); `metaForPath` solo devuelve el `canonical`.
  - `/n/principal` (el negocio por defecto) y cualquier otra ruta (`/login`, `/empezar`, `/verificar`, `/recuperar`, `/restablecer`, `/owner...`, `/plan/...`, `/cancelar/...`, `/admin...`, `/disponibilidad`, `/n/<slug>/<lo que sea>`): `robots: 'noindex'`, título `BookingApp` y sin `canonical`.
- `src/seo/usePageMeta.js`: hook que escribe en `document.head` el `<title>`, `meta[name=description]`, `meta[name=robots]`, `link[rel=canonical]`, `og:title`, `og:description`, `og:url`, `og:image` y un `<script type="application/ld+json" data-page-ld>`.
  - Crea lo que falta y, al desmontarse, borra lo que creó, igual que `useAppManifest`.
  - `src/seo/RouteMeta.jsx` lo usa con `metaForPath(location.pathname)`, y `App.jsx` lo monta una vez dentro del router.
- **Página de cada negocio (`Home`):** cuando cargan la marca y el catálogo, aplica:
  - título `<Negocio> — Reservá tu turno online`;
  - description `Reservá tu turno en <Negocio>: <servicio 1>, <servicio 2>, <servicio 3>. Elegí día y hora en minutos.`, con los primeros tres servicios en el orden del catálogo y cortada en 160 caracteres;
  - `robots: 'index, follow'` y `canonical` `SITE_URL + /n/<slug>`;
  - JSON-LD `LocalBusiness` (ver Data model).
- **`TenantLayout` en sus estados de error** ("No encontramos este negocio", "Este negocio no está disponible"): `robots: 'noindex'`.

**Frontend: portada prerenderizada:**

- **Build en dos pasos:**
  1. `vite build` arma la SPA, como hoy.
  2. `vite build --ssr src/prerender/entry.jsx` arma el renderizador. Después, `scripts/prerender.mjs` renderiza `/`, `/terminos` y `/privacidad` con `renderToString` y un router estático.
- **Salida del prerender:**
  - Escribe `dist/index.html` (portada), `dist/terminos.html` y `dist/privacidad.html`, con el HTML renderizado dentro de `#root` y en el `<head>` su meta: título, description, `canonical`, `robots`, Open Graph, Twitter y JSON-LD.
  - Si existe `VITE_GOOGLE_SITE_VERIFICATION`, la portada lleva `<meta name="google-site-verification" content="...">`.
  - El HTML vacío de la SPA (el `index.html` de hoy, con la meta neutra por defecto) pasa a `dist/spa.html`.
  - El mismo script genera `dist/robots.txt`:
    ```
    User-agent: *
    Allow: /
    Disallow: /api/
    Sitemap: <SITE_URL>/sitemap.xml
    ```
- **`vercel.json`**, en este orden, antes de `/api` y `/socket.io`, que no cambian:
  - `/sitemap.xml` → `https://booking-app-back.vercel.app/api/seo/sitemap.xml`
  - `/` → `/index.html`
  - `/terminos` → `/terminos.html`
  - `/privacidad` → `/privacidad.html`
  
  El catch-all `/(.*)` pasa a apuntar a `/spa.html`.
- **El cliente sigue montando con `createRoot`** (sin hidratación): reemplaza el HTML prerenderizado por el mismo contenido.
- **Arreglos para que el render en servidor no rompa.** Sin `window`/`document`, cada uno devuelve el valor de "sin preferencia o visible":
  - `src/config/appConfig.js` deja de leer `window.location` al cargarse el módulo: lo lee al pedirlo, con guarda `typeof window`.
  - Los inicializadores de `useState` de `usePrefersReducedMotion`, `useInView`, `TiltCard` y `FlapBoard` se protegen de la misma forma.

**Frontend: contenido e imagen:**

- **Línea visible en el hero de la portada:** `<p>` con el texto exacto `Sistema de reservas y agenda de turnos online`, arriba del `h1` actual. El `h1` no cambia.
- **Imagen al compartir:** `public/og/landing-hero.png`, de 1200×630, capturada con el pipeline local de capturas (`marketing/capture.spec.js`, viewport 1200×630 y `deviceScaleFactor: 1`). Se commitea el PNG; el script sigue en `marketing/`, que está en `.gitignore`.
- **`index.html` (que pasa a ser la SPA):** `lang="es-UY"` y meta neutra por defecto: título `BookingApp — Reservas online`, una description genérica, `og:site_name`, `og:locale es_UY`, `og:image` y `twitter:card summary_large_image`.
- **README:** una sección "SEO" con las variables `VITE_SITE_URL` y `VITE_GOOGLE_SITE_VERIFICATION`, y los pasos manuales: crear la propiedad en Search Console, poner el código de verificación en Vercel y enviar `https://www.bookingapp.lat/sitemap.xml`.

**Fuera de alcance:**

- **SSR o migrar de framework**, y prerenderizar la página de cada negocio. Por eso, un enlace de negocio compartido por WhatsApp muestra la tarjeta neutra, no la del negocio.
- **Hidratar** (`hydrateRoot`) en lugar de `createRoot`.
- **Comprar o configurar el dominio**, Google Business Profile, enlaces externos y campañas.
- **Páginas nuevas de contenido** (blog, páginas por rubro o por ciudad).
- **`FAQPage`, precios en JSON-LD e `hreflang`.**
- **Reglas para crawlers concretos** (permitir o bloquear bots específicos).
- **Cambiar el ajuste de "página pública"**, que sigue controlando solo `/disponibilidad`.
- **Las otras specs del pedido:** alta con Google, encuesta después del servicio y reseñas con foto.

## Data model

Sin colecciones ni campos nuevos en la base. Hay estructuras nuevas en código.

**Backend (`src/seo/`):**

```ts
// domain/indexable-business.ts
export interface BusinessIndexFacts {
  slug: string;
  active: boolean;        // tenant.status === 'active'
  isDefault: boolean;
  accessOpen: boolean;    // TenantAccessGate.isOpen(tenant)
  trialBlocked: boolean;  // trialStatusOf(...).blocked
  serviceCount: number;
}
export const isIndexable = (facts: BusinessIndexFacts): boolean =>
  facts.active && !facts.isDefault && facts.accessOpen && !facts.trialBlocked && facts.serviceCount > 0;

// domain/sitemap.ts
export const SITE_PAGES = ['/', '/terminos', '/privacidad'] as const;
/** Absolute URLs, XML-escaped, in the order given; no lastmod. */
export function sitemapXml(baseUrl: string, paths: readonly string[]): string;

// application/ports
export interface BusinessIndexSource { listFacts(): Promise<BusinessIndexFacts[]> } // SEO_BUSINESS_INDEX_SOURCE
export interface SiteUrl { read(): string | null }                                 // SEO_SITE_URL

// application/use-cases/build-sitemap.use-case.ts
// execute(): Promise<Result<string, SiteUrlMissing>>
```

- `BusinessIndexSource` se implementa en `infrastructure/` con `TenantDirectory`, `TenantAccessGate`, `GetTrialStatusUseCase` y el lector del catálogo, dentro de `scope.run` por negocio.
- `SiteUrl` reusa `EnvPublicAppUrl`, que lee `PUBLIC_APP_URL`. Si hace falta, se exporta desde su módulo.
- Los puertos se enlazan solo en `seo.module.ts`.

**Frontend:**

```js
// src/seo/route-meta.js
export const SITE_META = {
  '/': {
    title: 'Sistema de reservas y agenda de turnos online | BookingApp',
    description: 'Tus clientes reservan solos, las 24 horas, desde el celular. Agenda de turnos online para barberías, estética, consultorios y más, en Uruguay. Probá 21 días gratis.',
  },
  '/terminos': { title: 'Términos y condiciones | BookingApp', description: 'Términos y condiciones de uso de BookingApp, el sistema de reservas online.' },
  '/privacidad': { title: 'Política de privacidad | BookingApp', description: 'Cómo BookingApp trata los datos de los negocios y de sus clientes.' },
};
// metaForPath(pathname) -> { title, description?, canonical?, robots }
```

**JSON-LD de la portada (prerenderizado):**

```json
[
  { "@context": "https://schema.org", "@type": "SoftwareApplication", "name": "BookingApp",
    "applicationCategory": "BusinessApplication", "operatingSystem": "Web", "inLanguage": "es-UY",
    "url": "<SITE_URL>/", "description": "<description de />" },
  { "@context": "https://schema.org", "@type": "Organization", "name": "BookingApp", "url": "<SITE_URL>/",
    "logo": "<SITE_URL>/icon-512.png",
    "contactPoint": { "@type": "ContactPoint", "telephone": "+59898115693", "contactType": "sales", "areaServed": "UY" } }
]
```

**JSON-LD de un negocio (`Home`):**

```json
{ "@context": "https://schema.org", "@type": "LocalBusiness", "name": "<Negocio>", "url": "<SITE_URL>/n/<slug>",
  "image": "<logoUrl, si hay>",
  "address": { "@type": "PostalAddress", "streetAddress": "<dirección>", "addressCountry": "UY" },
  "potentialAction": { "@type": "ReserveAction", "target": "<SITE_URL>/n/<slug>" } }
```

- **Con un solo local con dirección,** va `address`.
- **Con varios,** en lugar de `address` va `location: [{ "@type": "Place", "name", "address": { PostalAddress } }]`.
- **Sin direcciones,** no va ninguno de los dos.

## Implementation plan

Cada paso deja el sistema funcionando. Las pruebas van primero (RED → GREEN).

1. **Back, dominio:** `isIndexable` (un test por cada condición y el caso que pasa) y `sitemapXml`: URLs absolutas, orden, escape de `&` y `<`, base sin barra final.
2. **Back, caso de uso y módulo:**
   - `BuildSitemapUseCase` con puertos en memoria: incluye las páginas del sitio y solo los negocios indexables, y devuelve `SiteUrlMissing` sin `PUBLIC_APP_URL`.
   - Adaptador `BusinessIndexSource` con `scope.run` por negocio, controlador `GET /api/seo/sitemap.xml`, exclusión en el `TenantMiddleware` y `seo` en `MIGRATED_MODULES` y `RESULT_MODULES`.
   - Test de integración HTTP: sin `x-tenant` responde 200 con XML y `Cache-Control`. Deja afuera el negocio suspendido, el vencido, el sin verificar, el que llegó al tope, el sin servicios y el por defecto. Sin URL responde 503.
   - Suite del back y build.
3. **Front, meta por ruta:**
   - `site-url.js`, `metaForPath` (un test por ruta indexable, por `/n/principal` y por cada familia de rutas con `noindex`), `usePageMeta` (crea, actualiza y limpia lo que creó) y `RouteMeta` en `App.jsx`.
   - Pasan los tests existentes de `App` y de las rutas.
4. **Front, página del negocio:**
   - `Home` aplica título, description, `canonical` y `LocalBusiness`, con los casos de uno, varios y ningún local con dirección.
   - `TenantLayout` aplica `noindex` en sus dos errores.
5. **Front, texto e imagen:**
   - La línea `Sistema de reservas y agenda de turnos online` arriba del `h1` (test en `SaasSite.landing.test.jsx`).
   - Meta neutra y `lang="es-UY"` en `index.html`.
   - Captura `public/og/landing-hero.png` de 1200×630.
6. **Front, render sin navegador:**
   - Guardas en `appConfig.js`, `usePrefersReducedMotion`, `useInView`, `TiltCard` y `FlapBoard`, con un test por cada uno que corre sin `window`/`document`.
   - Los tests existentes de esos módulos siguen pasando.
7. **Front, prerender:**
   - `src/prerender/entry.jsx`, `scripts/prerender.mjs`, el script `build` en dos pasos, `spa.html`, `robots.txt` y la meta de verificación opcional.
   - Test del script: los tres HTML contienen su `h1` y su texto real, su título, `canonical`, `robots` y Open Graph. La portada contiene el JSON-LD. `spa.html` no contiene el texto de la portada. `robots.txt` apunta al sitemap con `SITE_URL`.
8. **Deploy y docs:**
   - `vercel.json` con las cuatro reescrituras nuevas y el catch-all a `/spa.html`.
   - Sección SEO del README.
   - Cierre: suite completa del front, `npm run build`, e2e de la portada y del login de un negocio (la SPA sigue cargando en `/n/<slug>/admin`) y build del back.

## Acceptance criteria

- [x] `curl` (sin JS) a `/` devuelve HTML con el texto del hero, `<title>Sistema de reservas y agenda de turnos online | BookingApp</title>`, la description de `SITE_META['/']`, `canonical` `https://www.bookingapp.lat/`, `robots` `index, follow`, Open Graph con `og:image` de 1200×630 y JSON-LD `SoftwareApplication` y `Organization`.
- [x] `curl` a `/terminos` y a `/privacidad` devuelve su texto real, su título y su `canonical`.
- [x] Con `VITE_GOOGLE_SITE_VERIFICATION` definida, `/` lleva la meta de verificación. Sin la variable, no la lleva.
- [x] `/robots.txt` permite todo menos `/api/` y apunta a `https://www.bookingapp.lat/sitemap.xml`.
- [x] `/sitemap.xml` responde XML con `/`, `/terminos`, `/privacidad` y `/n/<slug>` de cada negocio indexable, todas con URLs absolutas.
- [x] El sitemap deja afuera al negocio suspendido, al de prueba vencida o suscripción cancelada, al de correo sin verificar, al que necesita elegir plan, al que llegó al tope de reservas, al que no tiene servicios y a `principal`.
- [x] Sin `PUBLIC_APP_URL` válida, `GET /api/seo/sitemap.xml` responde 503.
- [x] En el navegador, `/n/<slug>` de un negocio abierto tiene el título `<Negocio> — Reservá tu turno online`, la description con hasta tres servicios (máximo 160 caracteres), `robots` `index, follow`, `canonical` y JSON-LD `LocalBusiness` con sus direcciones.
- [x] `/n/principal`, los estados de error de `TenantLayout`, `/disponibilidad`, `/login`, `/empezar`, `/admin` y el resto de las rutas del panel llevan `robots` `noindex`.
- [x] La portada muestra `Sistema de reservas y agenda de turnos online` arriba del `h1`, que no cambia.
- [x] Una ruta de la SPA (por ejemplo `/n/<slug>/admin`) sigue cargando y su HTML inicial no contiene el texto de la portada.
- [x] La suite del front, la del back (unitarios, integración y arquitectura), los dos builds y los e2e de la portada y del login pasan.

## Decisiones tomadas y descartadas

- **Prerender de la portada y las legales en el build (tomada).** Les da a Google y a WhatsApp el contenido real sin cambiar de framework.
- **Migrar a SSR (descartada).** Es un cambio de framework y merece su propia spec.
- **Solo meta en `index.html` (descartada).** Todos los crawlers sin JS verían la misma meta y una portada vacía.
- **`createRoot` sobre el HTML prerenderizado, sin hidratación (tomada).** Es más simple y evita errores de diferencia entre servidor y cliente. El contenido es el mismo, así que no se nota.
- **El HTML de la SPA en `spa.html`, aparte (tomada).** Si el catch-all siguiera en `index.html`, cada ruta del panel arrancaría con el texto de la portada adentro.
- **Reescrituras explícitas en `vercel.json` (tomada).** No dependen de cómo Vercel resuelva las URLs limpias.
- **Hook propio `usePageMeta` (tomada).** `react-helmet-async` (descartada) suma una dependencia para algo que hoy son pocas etiquetas, y React 18 no sube el `<title>` solo.
- **Sitemap dinámico desde el backend (tomada).** Los negocios cambian todos los días.
- **Sitemap estático (descartada).** No vería los negocios.
- **"Indexable" se define como "puede recibir reservas" (tomada).** No basta con que la página responda: se excluye también al que llegó al tope de la prueba y al que no tiene servicios, porque una página que no deja reservar no le sirve al que viene de Google.
- **El ajuste "página pública" no cuenta (tomada).** Solo controla `/disponibilidad`, que queda con `noindex` porque es una vista parcial de la misma oferta.
- **El negocio que llegó al tope de la prueba (tomada):** sale del sitemap, pero su página no se marca `noindex`, porque el front no conoce ese estado sin un endpoint nuevo. Google la deja de visitar al no encontrarla en el sitemap, y cuando el negocio paga vuelve sola.
- **`principal` fuera de Google (tomada por el dueño).** Es el negocio de los enlaces viejos y del modo demo.
- **Canónica con `www` (corrección del 2026-12-24 durante la implementación).** `https://bookingapp.lat/` responde 308 a `https://www.bookingapp.lat/`; la URL canónica, el sitemap y `robots.txt` usan la dirección final para que Google no siga una redirección en cada página. El backend necesita `PUBLIC_APP_URL=https://www.bookingapp.lat` en Vercel.
- **El dominio sale de una variable (tomada).** En producción es `https://www.bookingapp.lat`; el back reusa `PUBLIC_APP_URL` y el front usa `VITE_SITE_URL`.
- **`robots.txt` sin `Disallow` del panel (tomada).** Si se bloquea el panel, Google no puede leer su `noindex` y podría listar la URL sin contenido. Solo se bloquea `/api/`.
- **Línea visible con las frases buscadas arriba del `h1` (tomada por el dueño).** Google pesa más el texto visible que la meta. El `h1` de marca no cambia.
- **Imagen 1200×630 del hero (tomada por el dueño).** El logo (descartado) se ve pobre en la tarjeta.
- **Tarjeta neutra para los enlaces de negocios compartidos (aceptada).** La tarjeta por negocio necesita SSR o render en el borde: queda fuera.
- **Sin `FAQPage` ni precios en JSON-LD (tomada).** Google muestra FAQ enriquecidas casi solo para sitios de salud o gobierno, y los precios vienen del backend en tiempo de ejecución, así que no están en el prerender.
- **`es-UY` (tomada por el dueño).** La portada ya habla de vos y apunta a Uruguay.

## Identified risks

- **El costo del sitemap crece con la cantidad de negocios.** Cada negocio implica lecturas de acceso, prueba y catálogo, y Atlas free tiene un límite de operaciones. Mitigación: la CDN de Vercel lo cachea una hora (`s-maxage=3600`), y Google lo pide pocas veces al día. Si pasa de unos cientos de negocios, hace falta una consulta agregada (otra spec).
- **Un componente de la portada que más adelante use `window` durante el render rompe el build del prerender.** Mitigación: el test del paso 7 corre en CI y falla antes del deploy.
- **Una reescritura mal ordenada en `vercel.json` puede servir la portada en rutas de la SPA, o la SPA en `/`.** Mitigación: un criterio de aceptación lo cubre, y el e2e del login de un negocio corre después del cambio.
- **Si `PUBLIC_APP_URL` o `VITE_SITE_URL` no coinciden con el dominio real**, la URL canónica apunta a otro sitio. Mitigación: las dos están en el README y en `.env.example`. El front tiene `https://www.bookingapp.lat` por defecto.
