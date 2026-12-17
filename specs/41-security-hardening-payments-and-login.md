# SPEC 41 — Nadie activa un plan sin pagar, el login de admin resiste ataques y la clave compartida desaparece

> **Status:** Implementado (2026-12-15), salvo el límite por IP (S2 y la parte por IP de S4), que espera `npx vercel login`; falta una corrida completa de la e2e (ver `odd/tasks/security-hardening-41.md`)
> **Depends on:** SPEC 20, SPEC 22, SPEC 23, SPEC 29
> **Date:** 2026-12-14
> **Objective:** Cerrar los cuatro riesgos más graves de la auditoría de seguridad del 2026-12-14: el checkout de prueba en producción, el login de admin sin límite de intentos, los límites que viven en memoria y la clave compartida `ADMIN_API_KEY`.

---

## Por qué existe esta spec

El 2026-12-14 se auditó el backend (`BookingApp_Back`) y el front leyendo el código. La integración con Mercado Pago está bien: verifica la firma del webhook, vuelve a consultar a la API de MP y procesa cada evento una sola vez. Pero aparecieron cuatro riesgos serios:

1. **Crítico.** `POST /api/admin/subscription/fake-checkout` se registra siempre (`billing.module.ts:85`). Toma el negocio del body (`fake-checkout.controller.ts:49`) y firma un evento de "pago aprobado" con el secreto del gateway falso. Si en producción `PAYMENT_GATEWAY` no es `mercadopago` (el valor por defecto es `fake`), cualquier dueño logueado se activa un plan pago sin pagar, y posiblemente el de otro negocio.
2. **Alto.** `POST /api/admin/session` no tiene límite de intentos. El bloqueo de 5 intentos del front (`authService.js`) se saltea llamando a la API directo.
3. **Alto.** Todos los límites (`SlidingWindowRateLimiter`, el de signup y el del login del dueño del sistema) cuentan en la memoria del proceso. En Vercel cada instancia cuenta por su lado y un arranque en frío los pone en cero. Además, con `trust proxy = 1` y el front como proxy, `request.ip` podría ser la IP del proxy para todos los visitantes.
4. **Alto.** La clave compartida `ADMIN_API_KEY` vale como dueño de **cualquier** negocio, con solo cambiar `X-Tenant` (`admin-key.guard.ts:54-60`). El front la guarda en `sessionStorage` (`authService.js:90`), donde un XSS la puede leer.

Decisiones cerradas con el dueño (2026-12-14):
- El checkout de prueba queda **solo fuera de producción**.
- Todos los negocios entran con email y contraseña, así que la clave compartida **se quita del todo**.
- Los contadores van a **MongoDB con TTL**.
- El login de admin acepta **5 intentos fallidos por email y 20 intentos por IP cada 15 minutos**.
- Todo esto va en **una sola spec**, incluida la migración de los tests que hoy entran con la clave.

## Scope

**Dentro:**

- **Checkout de prueba solo fuera de producción.**
  - `FakeCheckoutController` se registra solo si `PAYMENT_GATEWAY=fake` **y** `NODE_ENV` no es `production`. En cualquier otro caso, `POST /api/admin/subscription/fake-checkout` responde 404.
  - El negocio sale del negocio de la sesión (el que validó el guard), nunca del body. Un `tenant` en el body se ignora.
  - Al arrancar en producción con `PAYMENT_GATEWAY` distinto de `mercadopago`, el backend escribe en el log un aviso claro (`PAYMENT_GATEWAY is not "mercadopago" in production: paid plans cannot be charged`).
- **Contadores compartidos en MongoDB.**
  - Un adaptador nuevo, `MongoRateLimiter`, guarda un contador por clave y ventana en una colección `rate_limits` con índice TTL, así se borran solos.
  - El incremento es atómico (`findOneAndUpdate` con `$inc` y `upsert`), y funciona igual entre instancias de Vercel.
  - El puerto `RateLimiter` pasa a ser asíncrono: `tryConsume(key): Promise<boolean>`. El puerto de signup y el del login del dueño del sistema se pasan al mismo adaptador, cada uno con su propio prefijo de clave y sus límites actuales.
  - `SlidingWindowRateLimiter` y `InMemorySignupRateLimiter` quedan solo para tests unitarios; ningún módulo de producción los usa.
  - **Si MongoDB falla al contar:** los logins rechazan el intento con 503 (no se deja pasar a ciegas), y los endpoints públicos (disponibilidad y reservas) dejan pasar el pedido y lo registran en el log.
- **IP real del cliente.**
  - Antes de usar la IP como clave, se comprueba qué llega al backend detrás del proxy del front: `x-forwarded-for`, `x-real-ip` y `x-vercel-forwarded-for`. Para eso se usa un registro temporal en un deploy de preview, que se retira en el mismo paso.
  - Un helper `clientIp(request)` (infraestructura) devuelve la IP del visitante según lo comprobado. Todos los límites por IP lo usan.
  - Si no se puede obtener la IP real, la spec se detiene y vuelve al dueño **antes** de seguir con los límites por IP.
- **Límites del login de admin** (`POST /api/admin/session`):
  - Como máximo **5 intentos fallidos por email cada 15 minutos**, con el email normalizado (minúsculas y sin espacios).
  - Como máximo **20 intentos por IP cada 15 minutos**, exitosos o no.
  - Al pasarse responde **429** con `Retry-After` en segundos y el mensaje `Demasiados intentos. Probá de nuevo en unos minutos.`, sin decir si el email existe.
  - Un login exitoso no borra el contador por IP.
- **Fuera la clave compartida `ADMIN_API_KEY`:**
  - **Backend:**
    - El guard de admin acepta solo la cookie de sesión de una cuenta (SPEC 20) y pasa a llamarse `AdminAuthGuard`.
    - Se eliminan `EnvAdminCredentials`, `ADMIN_API_KEY`, `ADMIN_KEY_DISABLED_TENANTS`, el actor `kind: 'key'`, el camino de la clave en el gateway de socket.io (`bookings.gateway.ts`) y la mención en `scripts/admin-cli.ts`.
    - Un `Authorization: Bearer …` en una ruta de admin ya no autentica (401).
  - **Front:**
    - `authService.login` deja solo el camino de email y contraseña.
    - Se eliminan el modo `key`, `adminKey` de `sessionStorage` y el header `Authorization` de `adminService`.
    - El formulario de login pide un email (`type="email"`) y el texto ya no habla de "usuario".
    - El bloqueo por intentos del front se quita: lo decide el backend y el front muestra su mensaje (429).
  - **Tests:**
    - Las pruebas del backend que entran con la clave pasan a crear una cuenta y su sesión con un helper de test compartido.
    - Las e2e del front (`e2e/support/api.js`, `e2e/support/env.js` y las 19 specs que la usan) pasan a crear una cuenta dueña por negocio con `scripts/admin-cli.ts create` y a entrar con `POST /api/admin/session`.
  - **Docs:** se quitan `ADMIN_API_KEY` y `ADMIN_KEY_DISABLED_TENANTS` del README, de los ejemplos de `.env` y de `docs/`.

**Fuera de alcance:**

- `PLATFORM_API_KEY` (acceso del dueño del sistema, `/owner`): es otra credencial y no está afectada por este riesgo.
- Los `Authorization: Bearer` contra la API de Mercado Pago (`payments/infrastructure/mercadopago`): son el token de MP, no la clave compartida.
- Riesgos medios de la auditoría: recuperar contraseña, validación de entrada (zod / `ValidationPipe`, `sanitizeFilter`), captcha y tope en la reserva pública, headers de seguridad (helmet, CSP, HSTS). Van en otra spec.
- Monitoreo de errores (Sentry) y backups automáticos de Atlas.
- Rotar `PLATFORM_API_KEY` y `CRON_SECRET`: es una tarea manual del dueño (ver Risks).
- Borrar las copias duplicadas `* 2.ts` de `src/`.

## Data model

```ts
// Colección `rate_limits` (nueva). Un documento por clave y ventana.
{
  _id: string,        // `${scope}:${key}:${windowStart}`, ej. 'admin-login-email:ana@sur.uy:1734180000000'
  count: number,      // intentos contados en la ventana
  expiresAt: Date,    // fin de la ventana; índice TTL { expiresAt: 1 }, expireAfterSeconds: 0
}
```

```ts
// src/shared/application/rate-limiter.port.ts (cambia a asíncrono)
export interface RateLimiter {
  /** Counts one attempt of `key`; resolves whether it is allowed. Over the limit it is refused. */
  tryConsume(key: string): Promise<boolean>;
  /** Seconds until `key` may try again (for `Retry-After`); 0 when it may try now. */
  retryAfter(key: string): Promise<number>;
}
```

```ts
// Límites del login de admin
ADMIN_LOGIN_EMAIL_LIMIT = { attempts: 5, windowMs: 15 * 60_000, counts: 'failures' }
ADMIN_LOGIN_IP_LIMIT    = { attempts: 20, windowMs: 15 * 60_000, counts: 'all' }
```

Variables de entorno que **se eliminan**: `ADMIN_API_KEY` y `ADMIN_KEY_DISABLED_TENANTS`. No se agrega ninguna.

## Implementation plan

1. **Checkout de prueba fuera de producción.** Registrar `FakeCheckoutController` solo con `PAYMENT_GATEWAY=fake` y `NODE_ENV` distinto de `production`, tomar el negocio de la sesión y agregar el aviso de arranque. Tests HTTP: 404 en producción y con `mercadopago`; el `tenant` del body se ignora; el aviso sale en el log.
2. **IP real.** Desplegar a preview un registro temporal de los headers de IP, comprobar cuál trae la IP del visitante detrás del proxy del front y retirar el registro. Crear `clientIp(request)` con tests. Anotar en el log de esta spec qué header se eligió y la evidencia.
3. **Contador en MongoDB.** Crear `MongoRateLimiter` (con índice TTL), pasar el puerto a asíncrono y conectar los limitadores públicos, de signup y del login del dueño del sistema. Tests: atómico con pedidos concurrentes, la ventana vence, prefijos separados, y el comportamiento ante una falla de Mongo (503 en logins, pasa en públicos).
4. **Límites del login de admin.** Aplicar los límites por email y por IP a `POST /api/admin/session`, con 429 y `Retry-After`. Tests: el 6.º intento fallido del mismo email da 429, el 21.º intento de la misma IP da 429, el mensaje no revela si el email existe, y vale con mayúsculas y espacios.
5. **Fuera la clave en el backend.** Pasar a `AdminAuthGuard` solo con sesión, eliminar `EnvAdminCredentials` y el camino de la clave en socket.io y en el CLI, y crear el helper de test de cuenta más sesión. Migrar todas las pruebas que usaban la clave. Test: un `Bearer` en una ruta de admin da 401.
6. **Fuera la clave en el front.** Limpiar `authService`, `adminService` y el formulario de login, y mostrar el 429 del backend. Actualizar los tests unitarios del front y `src/contract/backendContract.test.js`.
7. **E2E sin clave.** Pasar `e2e/support/api.js` y `env.js` a cuenta y sesión, y actualizar las 19 specs. Correr la suite e2e completa.
8. **Cierre.** Quitar las variables de README, `.env` de ejemplo y `docs/`. Correr las suites unitarias de los dos repos, el build y el e2e. Revisar con `grep` que no quede `ADMIN_API_KEY` ni `ADMIN_KEY_DISABLED_TENANTS` en código, tests ni docs. Recordarle al dueño quitar `ADMIN_API_KEY` de Vercel y comprobar `PAYMENT_GATEWAY=mercadopago`.

## Acceptance criteria

- [ ] Con `NODE_ENV=production`, `POST /api/admin/subscription/fake-checkout` responde 404 sea cual sea `PAYMENT_GATEWAY`.
- [ ] Con `PAYMENT_GATEWAY=mercadopago`, el endpoint responde 404 también fuera de producción.
- [ ] En desarrollo con `fake`, el checkout de prueba activa el plan del negocio de la sesión, aunque el body mande otro `tenant`.
- [ ] En producción con `PAYMENT_GATEWAY` distinto de `mercadopago`, el arranque escribe el aviso en el log.
- [ ] Los límites públicos, de signup, del login del dueño del sistema y del login de admin cuentan en la colección `rate_limits`, y dos instancias del backend comparten el mismo contador.
- [ ] Los documentos de `rate_limits` tienen índice TTL sobre `expiresAt`.
- [ ] La IP que usan los límites es la del visitante detrás del proxy del front, con la evidencia anotada en el log de la spec.
- [ ] El 6.º intento fallido de un mismo email en 15 minutos responde 429 con `Retry-After`.
- [ ] El 21.º intento de una misma IP en 15 minutos responde 429 con `Retry-After`.
- [ ] La respuesta 429 es la misma exista o no el email.
- [ ] Si MongoDB falla al contar, el login de admin responde 503 y la reserva pública sigue funcionando.
- [ ] Un `Authorization: Bearer <cualquier valor>` en una ruta de admin o en socket.io no autentica (401 / conexión rechazada).
- [ ] `grep -r "ADMIN_API_KEY\|ADMIN_KEY_DISABLED_TENANTS"` no encuentra nada en código, tests ni docs de ningún repo.
- [ ] El front no guarda ninguna clave ni contraseña en `sessionStorage` ni en `localStorage`.
- [ ] El login del front pide un email y muestra el mensaje del 429 del backend.
- [ ] Las suites unitarias de los dos repos, el build del front y la suite e2e completa pasan.
- [ ] El dueño confirmó en Vercel que `PAYMENT_GATEWAY=mercadopago` y que `ADMIN_API_KEY` ya no existe.

## Decisions

**Tomadas:**

- **Checkout de prueba solo fuera de producción**, en vez de borrarlo: sigue sirviendo para desarrollo y e2e, y en producción no existe.
- **El negocio sale de la sesión.** Un dato de un body nunca decide sobre qué negocio se cobra.
- **Quitar la clave compartida del todo.** Todos los negocios usan email y contraseña (confirmado por el dueño); una credencial que abre todos los negocios no tiene lugar en producción.
- **Una sola spec**, por decisión del dueño, aunque incluya migrar los tests.
- **MongoDB con TTL** para los contadores: ya está en uso, no agrega servicios ni costo.
- **Ventana fija** (contador por ventana) en vez de ventana deslizante: un solo documento y una operación atómica por intento.
- **5 fallidos por email y 20 por IP cada 15 minutos.** El límite por email frena el ataque a una cuenta; el de IP frena el ataque a muchas cuentas desde un lugar.
- **Ante una falla de Mongo:** los logins fallan cerrados (503) y lo público falla abierto (con log). Un login sin límite es un riesgo; una agenda caída es una pérdida para el negocio.
- **El bloqueo lo decide el backend.** El del front se saltea llamando a la API.
- **Renombrar el guard a `AdminAuthGuard`.** Su nombre ya no puede hablar de una clave que no existe.

**Descartadas:**

- **Borrar el checkout de prueba.** Obligaría a reescribir los e2e de planes sin ganar seguridad extra.
- **Apagar la clave solo en producción.** El código y la superficie seguirían existiendo.
- **Upstash Redis.** Es más rápido, pero suma un servicio y una cuenta.
- **`@nestjs/throttler` con su almacenamiento en memoria.** Tiene el mismo problema que hoy en Vercel.
- **Dos specs** (una para la clave, otra para el resto). El dueño eligió una sola.

## Risks

- **Ataque activo antes de esta spec.** Si en producción `PAYMENT_GATEWAY` no es `mercadopago`, el checkout de prueba ya se puede usar hoy. Mitigación: el dueño lo revisa en Vercel **antes** de implementar; además conviene revisar en la base los planes activados sin pago real de Mercado Pago (eventos `fake_evt_…`).
- **Latencia en los logins y en la reserva pública.** Contar en Mongo agrega una consulta por pedido. Mitigación: una sola operación atómica por intento, con el índice en `_id`.
- **Dueños bloqueados por error.** Con 5 intentos un dueño que se equivoca espera hasta 15 minutos. No hay recuperar contraseña todavía (va en otra spec).
- **Migración de tests grande.** Cerca de 25 archivos del backend y 21 del front cambian su forma de entrar. Mitigación: un helper de cuenta y sesión compartido; los pasos 5 y 7 no cierran sin la suite completa en verde.
- **Secretos expuestos.** Durante la auditoría se imprimieron en la transcripción de un agente dos líneas del `.env` local (`PLATFORM_API_KEY` y `CRON_SECRET`). Mitigación: el dueño los rota (fuera de esta spec).
- **Cambio de contrato.** Quitar la clave rompe a cualquier script o integración externa que la use. Mitigación: en la búsqueda solo apareció el uso de los tests; si existe otro cliente, el dueño lo avisa antes del paso 5.
