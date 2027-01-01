# SPEC 48 — Headers de seguridad, limpieza antes de producción y tests estables

> **Status:** Implementado (2026-12-30); verificado en producción (2027-01-01)
> **Depends on:** SPEC 41
> **Date:** 2026-12-27
> **Objective:** Que el backend responda con los headers de seguridad de `helmet`, que no queden archivos ni scripts rotos o documentación desactualizada, y que `npx jest` pase siempre.

---

## Por qué existe esta spec

La auditoría del 2026-12-27 encontró:

- **Sin headers de seguridad.** No hay `helmet` en `package.json` ni en `src/main.ts`.
- **Restos:**
  - `check-bookings.js` en la raíz usa `mongodb` y `dotenv`, que no están en las dependencias, y una variable inexistente (`MONGODB_URI`).
  - El script `migrate` de `package.json:16` apunta a `src/migrate-barber-to-professional.ts`, que no existe.
- **Documentación desactualizada:**
  - `docs/atlas-limits.md:43-45` dice que los límites cuentan "por proceso", pero desde la spec 41 viven en MongoDB.
  - `odd/tasks/whatsapp-bot.md` dice "all done", pero el módulo se eliminó y `src/architecture.spec.ts:70-86` exige que no exista.
- **Un test intermitente.** La corrida del 2026-12-27 dio 1 fallo en 2717 y la siguiente, 0.

## Scope

**Dentro:**

- Agregar `helmet` como dependencia y aplicarlo en `createApp` (`src/main.ts`) con `crossOriginResourcePolicy: { policy: 'cross-origin' }`, así las imágenes servidas por el backend se siguen viendo en el front.
- Borrar `check-bookings.js` y el script `migrate`.
- Corregir `docs/atlas-limits.md` (límites en MongoDB).
- Marcar `odd/tasks/whatsapp-bot.md` como `Obsoleto`, con la fecha y el motivo. La spec 26 no cambia: es la que quitó WhatsApp y sigue `Implementado`.
- Encontrar el test intermitente:
  - correr `npx jest` en bucle hasta que falle, o un máximo de 10 corridas;
  - corregir la causa: reloj real, orden entre tests o estado compartido;
  - dejar un test que fije el caso.

**Fuera de scope (para futuras specs):**

- Quitar socket.io. El front todavía usa `socket.io-client` (`src/services/realtimeService.js`), así que sacarlo toca los dos repos.
- Sentry o cualquier otro registro de errores.
- Cambiar el proveedor de email.
- Migrar a hexagonal `catalog`, `bookings`, `availability`, `admin`, `auth` y `email`.
- Cambiar las cachés en memoria.

## Data model

No introduce estructuras de datos nuevas.

## Implementation plan

1. Test HTTP que pide `/health` y espera `x-content-type-options: nosniff`, `x-frame-options` y la ausencia de `x-powered-by`. Tiene que fallar (RED).
2. `npm install helmet` y `app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))` en `createApp`. El test pasa y los tests HTTP existentes siguen en verde. `/api/seo/sitemap.xml` sigue respondiendo con su `Content-Type`.
3. Borrar `check-bookings.js` y el script `migrate`, y verificar que `npm run build` siga en verde.
4. Corregir `docs/atlas-limits.md` y `odd/tasks/whatsapp-bot.md`.
5. Reproducir el test intermitente, identificarlo por nombre, corregir la causa y anotarla en el commit.

## Acceptance criteria

- [x] Las respuestas del backend traen `x-content-type-options: nosniff` y no traen `x-powered-by`.
- [x] Las respuestas traen `cross-origin-resource-policy: cross-origin`.
- [x] El CORS de producción sigue igual: un origen de `ALLOWED_ORIGINS` pasa y uno ajeno no.
- [x] `check-bookings.js` no existe y `package.json` no tiene el script `migrate`.
- [x] `docs/atlas-limits.md` no dice que los límites cuentan por proceso.
- [x] `odd/tasks/whatsapp-bot.md` dice `Obsoleto`.
- [x] `npx jest` pasa 10 corridas seguidas sin fallos.
- [x] `npx tsc --noEmit` y `npm run build` en verde.

## Decisions

- **Sí:** `helmet` con la configuración por defecto, salvo CORP. Es el estándar para Express y una API JSON no necesita afinar la CSP.
- **Sí:** CORP `cross-origin`. Con el valor por defecto (`same-origin`), el navegador bloquearía los recursos que el front pida a otro origen.
- **No:** quitar socket.io en esta spec. El front lo usa, y sacarlo pide una spec de los dos repos.
- **No:** cambiar las cachés en memoria. Sus TTL son cortos (`TENANT_CACHE_TTL_MS = 60_000`, `ACCESS_CACHE_MS = 30_000`): una suspensión o un pago se ven en todas las instancias en menos de un minuto.
- **No:** Sentry por ahora. Decisión del dueño del 2026-12-27; los logs de Vercel alcanzan para el arranque.

## What is **not** in this spec

- Quitar socket.io.
- Sentry.
- Cambiar el proveedor de email.
- La migración hexagonal de los módulos viejos.
- Cambiar las cachés.

Cada uno de estos, si llega, va en su propia spec.
