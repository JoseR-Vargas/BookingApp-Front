# SPEC 42 — Recuperar la contraseña por mail, y ningún dato sin validar entra por una puerta pública

> **Status:** Implementado
> **Depends on:** SPEC 20, SPEC 41
> **Date:** 2026-12-15
> **Objective:** Que una cuenta de negocio recupere su contraseña con un enlace por mail, de un solo uso y válido por 30 minutos, y que todo endpoint público, de login o de signup valide tipos y largos con zod antes de llegar a la lógica.

---

## Por qué existe esta spec

La auditoría de seguridad del 2026-12-14 dejó dos riesgos medios que se resuelven juntos:

1. **No hay forma de recuperar la contraseña.** Un dueño o un empleado que la olvida depende del dueño de la plataforma. No existe ninguna ruta `forgot` ni `reset`.
2. **Los datos entran sin validar.**
   - Los bodies llegan directo a los casos de uso (`bookings.controller.ts:98-101,173-176`).
   - `requireBookingFields` solo chequea que los valores no estén vacíos, no que sean texto (`booking.rules.ts:35-43`).
   - Nada filtra los operadores de MongoDB (`{"$gt": ""}`).
   - `notes` admite hasta 1 MB.
   - Además, el 500 de reservas devuelve `error.message` al cliente (`bookings.controller.ts:59-62`).

Decisiones cerradas con el dueño (2026-12-15):
- El enlace dura **30 minutos**.
- Solo lo usan las **cuentas de negocio**; `/owner` queda afuera.
- Se aceptan **3 pedidos por email por hora**.
- Después del reset **se cierran todas las sesiones y la persona vuelve al login**.
- La librería es **zod**.
- Se validan los endpoints **públicos y los de login y signup**; los del panel van en otra spec.
- Las notas tienen un tope de **500 caracteres**.
- Un error de validación responde **400 con un mensaje general y los nombres de los campos**.
- **Se arregla** el 500 de reservas.

## Scope

**Dentro:**

- **Pedir el enlace: `POST /api/admin/password/forgot`** (`X-Tenant` del negocio, body `{ email }`).
  - Responde **siempre 202** con `{ message: 'Si el email tiene una cuenta, te enviamos un enlace para cambiar la contraseña.' }`, exista o no la cuenta y esté activa o no.
  - El mail se envía sin esperarlo dentro de la respuesta, para que el tiempo de respuesta no revele si la cuenta existe.
  - Para el negocio por defecto el enlace es `<url>/restablecer?token=…` (lo arma el helper existente de URL pública); para los demás, `/n/<slug>/restablecer?token=…`. El front tiene las dos rutas.
  - Si la cuenta existe y está activa, se crea un token de 32 bytes aleatorios. Se guarda **solo su hash SHA-256**, vence a los **30 minutos** y es de un solo uso. Pedir un enlace nuevo invalida los anteriores de esa cuenta.
  - Límite: **3 pedidos por email normalizado (trim + minúsculas) por hora**, con el contador de MongoDB de la SPEC 41 (scope `password-forgot`). Al pasarse responde 429 con `Retry-After` y el mensaje `Demasiados intentos. Probá de nuevo en unos minutos.`
- **Mail del enlace:** asunto `Cambiá tu contraseña de BookingApp`, con el nombre del negocio, el enlace `<url pública del negocio>/n/<slug>/restablecer?token=<token>`, el aviso "El enlace vence en 30 minutos y sirve una sola vez" y "Si no lo pediste, ignorá este mail". Lo envía el servicio de mail existente y el HTML va escapado.
- **Cambiar la contraseña: `POST /api/admin/password/reset`** (`X-Tenant`, body `{ token, password }`).
  - Con un token válido, vigente, sin usar y del mismo negocio, cambia la contraseña reutilizando el caso de uso existente `rotate-admin-password` (que cierra todas las sesiones de la cuenta) y marca el token como usado. Responde 200 con `{ message: 'Listo. Ya podés entrar con tu contraseña nueva.' }`.
  - Si el token es desconocido, venció, ya se usó o es de otro negocio, responde 400 con `El enlace no es válido o ya venció. Pedí uno nuevo.`
  - La contraseña respeta `MIN_PASSWORD_LENGTH` (10) y el máximo existente. Si no cumple, responde 400 con `La contraseña debe tener al menos 10 caracteres.`
  - No abre sesión.
- **Front:**
  - En el login (`/n/<slug>/login` y `/login`), un enlace `¿Olvidaste tu contraseña?` lleva a `/n/<slug>/recuperar` (o `/recuperar` para el negocio por defecto). Esa página pide el email y muestra siempre el mensaje del 202 (o el del 429).
  - `/n/<slug>/restablecer?token=…` (y `/restablecer` para el negocio por defecto) pide la contraseña nueva dos veces. Las dos tienen que coincidir y tener al menos 10 caracteres, y se valida en el front antes de enviar.
  - Si el reset sale bien, muestra el mensaje del 200 y un botón `Ir a iniciar sesión`.
  - Si sale mal, muestra el mensaje del 400 y un enlace `Pedir un enlace nuevo`.
  - El token nunca se guarda en `localStorage` ni en `sessionStorage`.
- **Validación con zod en el backend:**
  - Se agrega la dependencia `zod`. Los esquemas viven en `infrastructure/http` de cada módulo; `domain/` y `application/` no importan zod.
  - Un helper compartido `parseInput(schema, input)` devuelve el dato tipado o lanza **400** con `{ statusCode: 400, message: 'Datos inválidos.', fields: ['phone', 'notes'] }`. Lista los nombres de los campos con problema, sin el detalle de zod.
  - Los objetos son estrictos: se descartan las claves desconocidas y nunca se aceptan objetos donde va un texto (así ningún operador `$…` llega a Mongo).
  - Endpoints que se validan:
    - **reservas:** `POST /api/bookings`, `POST /api/bookings/availability` y las rutas de cancelación por token;
    - **disponibilidad:** `GET /api/availability` y `GET /api/public-availability` (query);
    - **login y signup:** `POST /api/admin/session`, `POST /api/owner/session`, `POST /api/signup`, el reenvío de verificación y `GET /api/signup/verify` (query);
    - **recuperación:** los dos endpoints nuevos de contraseña.
  - Topes de la reserva pública: nombre 1–80, email válido hasta 254, teléfono hasta 30, **notas hasta 500**, fecha `YYYY-MM-DD`, hora `HH:MM`, ids con el formato `[A-Za-z0-9_-]{1,100}` (los ids del catálogo son slugs como `corte-clasico`, no ObjectId; decisión de implementación del 2026-12-15). Los demás campos de texto tienen un tope explícito en su esquema.
- **Defensa extra en Mongoose:** `mongoose.set('sanitizeFilter', true)` al arrancar, para que un filtro con operadores que venga de un dato del usuario se trate como texto. En Mongoose 7 eso reescribe también los operadores que escribe el propio código, así que esos van envueltos en `trusted()` y los tests de integración corren con `sanitizeFilter` activo.
- **El 500 de reservas** (`bookings.controller.ts:59-62`) responde `Error interno. Probá de nuevo en unos minutos.` y registra el detalle en el log, igual que el filtro global.
- **El formulario de reserva del front** aplica los mismos topes (`maxLength` y su esquema zod), así un cliente no llega al 400 por escribir de más. Como el front escapa el HTML antes de enviar (`&` → `&amp;`), el esquema mide el largo del texto **ya escapado**.

**Fuera de alcance:**

- Recuperar la contraseña de `/owner` (dueño de la plataforma).
- Validar los endpoints del panel (admin), con el `logo` y las fotos incluidos: va en otra spec.
- Captcha y tope diario en la reserva pública, y headers de seguridad (helmet, CSP, HSTS): SPEC 43.
- El límite por IP del login (SPEC 41, pendiente del diagnóstico en Vercel).
- Cambiar el límite global del body JSON (1 MB): el panel sube imágenes por JSON.
- Que el reenvío de verificación responda 500 en vez de 503 si Mongo cae (seguimiento de la SPEC 41).

## Data model

```ts
// Colección nueva `admin_password_resets` (con el plugin de negocio: cada negocio ve solo las suyas).
{
  _id: ObjectId,
  tenantId: ObjectId,      // negocio (plugin de tenancy)
  userId: ObjectId,        // la cuenta
  tokenHash: string,       // SHA-256 del token (hex); índice único
  expiresAt: Date,         // creación + 30 min; índice TTL (expireAfterSeconds: 0)
  usedAt: Date | null,     // se marca al usarlo; un token usado nunca vuelve a servir
  createdAt: Date,
}
```

```ts
// Respuesta 400 de validación (todas las puertas validadas)
{ statusCode: 400, message: 'Datos inválidos.', fields: string[] }
```

```ts
// Constantes
PASSWORD_RESET_TTL_MS = 30 * 60_000
PASSWORD_FORGOT_LIMIT = { max: 3, windowMs: 60 * 60_000 }   // por email normalizado
BOOKING_LIMITS = { name: 80, email: 254, phone: 30, notes: 500 }
```

## Implementation plan

1. **Base de validación (back).** Agregar `zod`, el helper `parseInput` con su respuesta 400 y `sanitizeFilter`, y arreglar el 500 de reservas. Tests: claves desconocidas descartadas, un objeto en vez de un texto da 400 con el campo, el 500 no filtra el mensaje y `sanitizeFilter` está activo.
2. **Puertas públicas (back).** Esquemas y validación en reservas, disponibilidad (con la pública) y cancelación. Tests HTTP por endpoint: tipos, topes (las notas de 501 caracteres dan 400), formatos de fecha, hora e id, y `{"$gt": ""}` da 400.
3. **Login y signup (back).** Esquemas en el login de admin, el login del dueño, el signup, el reenvío y la verificación. Los tests de la SPEC 41 (límites, 429, 503) siguen pasando.
4. **Recuperar la contraseña (back).** Dominio y casos de uso (pedir y restablecer), repositorio Mongo de `admin_password_resets` con índices, mail del enlace, límite de 3 por hora y los dos endpoints. Tests: 202 igual exista o no la cuenta, token guardado hasheado, vence a los 30 minutos, un solo uso, un pedido nuevo invalida el anterior, otro negocio da 400, sesiones cerradas después del reset, 429 al 4.º pedido y contraseña corta da 400.
5. **Front.** Enlace en el login, páginas `recuperar` y `restablecer` (con y sin slug), y topes en el formulario de reserva. Tests de las páginas: mensajes del 202, 429, 200 y 400, las contraseñas deben coincidir y el token nunca se guarda.
6. **E2E.** Pedir el enlace desde el login muestra el mensaje del 202. Una reserva con notas de 501 caracteres no se puede enviar desde la UI. El flujo completo del enlace se cubre en los tests HTTP del backend, porque la suite no tiene buzón de mail.
7. **Cierre.** Suites unitarias y de integración de los dos repos, build y e2e completa. Actualizar `docs/` del backend con los endpoints nuevos.

## Acceptance criteria

- [ ] `POST /api/admin/password/forgot` responde 202 con el mismo body para un email con cuenta, sin cuenta y con cuenta inactiva.
- [ ] Con una cuenta activa se envía un mail con el enlace `/n/<slug>/restablecer?token=…` (o `/restablecer?token=…` en el negocio por defecto); sin cuenta no se envía nada.
- [ ] En `admin_password_resets` se guarda el hash SHA-256 del token, nunca el token.
- [ ] Un token sirve una sola vez; un pedido nuevo invalida el anterior; a los 30 minutos ya no sirve.
- [ ] Un token de otro negocio responde 400 con `El enlace no es válido o ya venció. Pedí uno nuevo.`
- [ ] Después de un reset exitoso, todas las sesiones abiertas de esa cuenta dejan de funcionar (401) y no se abre ninguna sesión nueva.
- [ ] El 4.º pedido de un mismo email en una hora responde 429 con `Retry-After`.
- [ ] Una contraseña de menos de 10 caracteres responde 400 y no cambia nada.
- [ ] El login muestra `¿Olvidaste tu contraseña?` y lleva a la página de recuperar del mismo negocio.
- [ ] La página de restablecer exige dos contraseñas iguales de al menos 10 caracteres y nunca guarda el token en el almacenamiento del navegador.
- [ ] Todos los endpoints listados en el Scope responden 400 con `{ message: 'Datos inválidos.', fields }` ante un tipo incorrecto o un largo excedido.
- [ ] Un body con `{"$gt": ""}` en cualquier campo de texto de esos endpoints responde 400.
- [ ] Una reserva con notas de 501 caracteres responde 400; con 500, pasa.
- [ ] `mongoose.set('sanitizeFilter', true)` está activo en el arranque.
- [ ] El 500 de reservas no incluye el mensaje interno en la respuesta.
- [ ] `domain/` y `application/` del backend no importan zod (el test de arquitectura lo comprueba).
- [ ] Las suites unitarias y de integración de los dos repos, el build del front y la e2e completa pasan.

## Decisions

**Tomadas:**

- **Enlace por mail de 30 minutos y de un solo uso**, con solo el hash guardado. Si la base se filtra, los tokens no sirven.
- **Siempre 202 con el mismo mensaje y el mail fuera de la respuesta.** Ni el body ni el tiempo revelan qué emails tienen cuenta.
- **Reutilizar `rotate-admin-password`.** Ya cambia la contraseña y cierra las sesiones; no se duplica esa lógica.
- **Cerrar sesiones y volver al login**, sin entrar automáticamente. Si alguien había entrado sin permiso, queda afuera, y la persona confirma su contraseña nueva entrando.
- **zod**, la misma librería que el front, con esquemas en infraestructura. No necesita decoradores y respeta las capas.
- **400 con mensaje general y nombres de campos.** No expone detalles internos de zod y el front ya valida antes.
- **`sanitizeFilter` además de zod.** Es una segunda barrera por si algún endpoint queda sin esquema.
- **Notas de 500 caracteres.** Alcanza para una aclaración y corta el abuso de 1 MB.

**Descartadas:**

- **Código de 6 dígitos en vez de enlace.** Se puede adivinar más fácil y necesita su propio límite de intentos.
- **Entrar automáticamente después del reset.** Es un paso menos, pero menos claro ante un acceso indebido.
- **class-validator + ValidationPipe.** Son dos dependencias y decoradores en los DTO, distinto del front.
- **Validar también el panel ahora.** Son unos 40 endpoints: duplicaría el tamaño de la spec.
- **Recuperar la contraseña de `/owner`.** Es la cuenta más poderosa; se maneja por variables de entorno.

## Risks

- **Un mail que no llega.** Si el servicio de mail falla, la persona no recibe el enlace y el 202 no lo dice. Mitigación: se registra el error en el log; el dueño de la plataforma puede seguir rotando contraseñas a mano.
- **Romper clientes que mandan campos de más o con otro tipo.** Mitigación: las claves desconocidas se descartan (no dan error), y el front ya envía los tipos correctos; la e2e completa lo confirma.
- **Spam de mails a una víctima.** Mitigación: 3 por hora por email. El límite por IP está pendiente (SPEC 41).
- **Enlaces viejos en el buzón.** Mitigación: vencen a los 30 minutos y un pedido nuevo invalida los anteriores.
- **Agregar una dependencia (zod) al backend.** Mitigación: es la misma versión mayor que usa el front, sin dependencias transitivas.
