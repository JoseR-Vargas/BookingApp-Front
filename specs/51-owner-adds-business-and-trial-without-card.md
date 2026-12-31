# SPEC 51 — El dueño agrega negocios desde su dashboard y la prueba de 21 días vuelve a ser sin tarjeta

> **Status:** Implementado (2026-12-31); e2e completo en verde (104/104)
> **Depends on:** SPEC 27, SPEC 32, SPEC 33, SPEC 34, SPEC 35, SPEC 42
> **Date:** 2026-12-30
> **Objective:** Que el dueño de la plataforma cree negocios desde `/owner/negocios` invitando al admin por correo, y que todo negocio nuevo (desde el dashboard o desde la web) empiece con la prueba Pro de 21 días sin tarjeta y deba pagar al terminarla.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-30): "crea en el dashboard del owner la opcion de inscribir negocios agregar negocios, inician con el plan gratuito y los 21 dias le requiera el pago para poder seguir... y a todos los que se registren por la pag vamos a hacerlo de esa manera tambien asi es mas facil de entrar, hoy en dia la prueba gratis de 21 dias te exige agregar una tarjta de verificacion...."

Hoy (SPEC 35, `SIGNUP_TRIAL=card` por defecto) el alta pública exige autorizar una tarjeta en Mercado Pago, y `/owner/negocios` solo lista, ve, suspende y borra: no puede crear.

Decisiones cerradas con el dueño (2026-12-30):

- **La prueba es la prueba Pro de 21 días** de la SPEC 33 (12 profesionales, 2 locales, 500 reservas al mes, página pública, recordatorios).
- **Registro público sin tarjeta y con correo verificado:** vuelve el modo `email` de la SPEC 34 (un correo = una prueba, sin correos desechables).
- **Alta desde `/owner`:** el dueño carga los mismos datos del registro público, sin contraseña ni plan; el admin recibe un correo con un enlace para crear su contraseña.
- **Los 21 días corren desde que el admin crea su contraseña** (crearla confirma el correo, como en la SPEC 34).
- **El alta desde `/owner` respeta "un correo, una sola prueba".**
- **El enlace de invitación dura 7 días**, con botón "Reenviar invitación" en `/owner`; reenviar invalida el anterior.
- **Día 22 sin pago:** igual que la SPEC 32 (público responde 404, panel abierto con aviso y botón para pagar).
- **Negocios ya creados con prueba con tarjeta (`requiresCard`) siguen como están.**

## Scope

**Dentro:**

- **Registro público sin tarjeta:**
  - `SIGNUP_TRIAL` pasa a tener `email` por defecto. `card` sigue existiendo y se elige solo con la variable explícita; `off` sigue para desarrollo y tests.
  - En modo `email`, `POST /api/signup` ignora `planId` y no crea checkout en Mercado Pago (comportamiento de las SPEC 33 y 34).
  - El formulario `/registro` deja de pedir el plan y de redirigir a Mercado Pago; al terminar muestra "Confirma tu correo" (SPEC 34).
  - La portada deja de decir que se pide tarjeta: "21 días gratis, sin tarjeta. Al terminar eliges un plan para seguir."
- **Alta desde `/owner/negocios`:**
  - Botón "Agregar negocio" que abre un formulario con nombre del negocio, dirección, nombre del admin y correo del admin (los campos de `/registro` menos contraseña y plan), con las mismas validaciones zod del alta pública.
  - `POST /api/platform/tenants` (sesión del dueño; `X-Platform-Key` también sirve, como en la SPEC 27) crea el negocio con el mismo aprovisionamiento del alta pública: datos de ejemplo, prueba Pro pendiente de activar, correo reclamado en `trial_emails`.
  - El admin se crea **sin contraseña utilizable**: no puede entrar hasta aceptar la invitación.
  - Se envía el correo de invitación con el enlace `<url pública>/n/<slug>/activar?token=<token>`, válido **7 días** y de un solo uso.
  - Mientras la invitación no se acepta, el negocio queda cerrado a lo público (404, como un negocio sin correo confirmado en la SPEC 34).
  - El detalle del negocio en `/owner` muestra "Invitación pendiente (vence el <fecha>)" y el botón "Reenviar invitación" → `POST /api/platform/tenants/:id/invitation`, que crea un enlace nuevo de 7 días e invalida los anteriores.
- **Aceptar la invitación:**
  - Página `/n/<slug>/activar?token=…`: pide la contraseña dos veces (iguales, mínimo 10 caracteres, validado en el front antes de enviar).
  - `POST /api/admin/invitation/accept` (`X-Tenant`, body `{ token, password }`): con token válido, vigente, sin usar y del mismo negocio, fija la contraseña, marca el correo como confirmado, arranca los 21 días de prueba Pro desde ese momento, marca el token usado y responde 200.
  - Token desconocido, vencido, usado o de otro negocio → 400 `El enlace no es válido o ya venció. Pide uno nuevo al administrador de BookingApp.`
  - Al aceptar, la página muestra "Listo. Ya puedes entrar a tu negocio." y un botón "Ir a iniciar sesión".
- **Errores del alta desde `/owner`:** correo ya usado en una prueba → 409 con el mensaje de la SPEC 34; correo desechable → el mismo rechazo de la SPEC 34; slug ocupado → el mismo error del alta pública. El formulario muestra el mensaje del backend.
- **Al terminar los 21 días:** sin cambios, aplica la SPEC 32 (y la SPEC 33 para la suscripción `trialing` vencida).
- Docs y `.env.example` (`SIGNUP_TRIAL=email` por defecto).

**Fuera:**

- Tocar los negocios ya creados con `requiresCard` o con suscripción en Mercado Pago.
- Borrar el código del modo `card` (queda disponible por variable).
- Que el dueño elija un plan pago, un descuento o más días al crear el negocio (para más días ya existe "Extender prueba", `POST /api/platform/tenants/:id/trial`).
- Que el dueño ponga o vea la contraseña del admin.
- Crear negocios en lote o importar desde un archivo.
- Correos de aviso antes de que venza la prueba.

## Data model

Colección nueva `admin_invitations` (con el plugin de negocio de la SPEC 18):

```ts
AdminInvitation {
  tenantId: string,
  adminUserId: string,
  tokenHash: string,      // SHA-256 hex del token de 32 bytes; índice único
  expiresAt: Date,        // creación + 7 días
  usedAt: Date | null,    // un token usado nunca vuelve a servir
  revokedAt: Date | null, // lo marca "Reenviar invitación" en los anteriores
  createdAt: Date,
}
```

- El token real solo viaja en el correo.
- `tenants`: reusa `pendingEmailVerification` / `emailVerifiedAt` de la SPEC 34; no hay campos nuevos. Un negocio con invitación pendiente se lee igual que un negocio sin correo confirmado.
- `GET /api/platform/tenants/:id` agrega `invitation: { pending: boolean, expiresAt: string | null }`.
- Contraseña sin utilizar: el admin se crea con un hash que ninguna contraseña verifica (decisión de implementación: el mismo hasheador de `auth` sobre 32 bytes aleatorios descartados).

## Implementation plan

1. **Modo por defecto (RED/GREEN):** `EnvVerificationPolicy` devuelve `email` sin variable; `card` y `off` siguen eligiéndose explícitamente; `EMAIL_VERIFICATION=off` sigue valiendo `off`. Actualizar los tests de la SPEC 35 que daban `card` por defecto, fijando `SIGNUP_TRIAL=card` en ellos.
2. **Invitación en dominio y aplicación (RED/GREEN):** puerto `AdminInvitationStore` (crear, revocar las del admin, buscar por hash, marcar usada) con adaptador Mongo y en memoria; puerto `InvitationMailer` con adaptador del servicio de mail (HTML escapado). Caso de uso `InviteBusiness` en `signup`: reclama el correo, aprovisiona con el mismo `ProvisionBusiness`, crea el admin sin contraseña utilizable, emite la invitación y libera el correo si el aprovisionamiento falla.
3. **Aceptar y reenviar (RED/GREEN):** caso de uso `AcceptInvitation` (fija la contraseña con el caso de uso existente de `auth`, confirma el correo y arranca la prueba con la misma lógica de `VerifyEmail`); caso de uso `ResendInvitation` (revoca las anteriores, emite una nueva de 7 días).
4. **HTTP:** `POST /api/platform/tenants` y `POST /api/platform/tenants/:id/invitation` bajo la sesión del dueño; `POST /api/admin/invitation/accept` público con zod (`token` y `password` 10–128); `invitation` en el detalle del negocio. Errores de dominio mapeados por el filtro existente.
5. **Front:** "Agregar negocio" y su formulario en `OwnerBusinesses`; "Invitación pendiente" y "Reenviar invitación" en el detalle; página `/n/<slug>/activar`; `/registro` sin plan ni redirección a Mercado Pago; copy de la portada.
6. **Docs, `.env.example`, e2e:** alta desde `/owner` → correo de invitación (mail falso de tests) → activar → login → panel en prueba Pro con 21 días; alta pública sin tarjeta.

## Acceptance criteria

- [ ] Sin `SIGNUP_TRIAL` definido, `POST /api/signup` responde 201 sin `checkoutUrl`, el negocio queda con `requiresCard` ausente o `false` y se envía el correo de confirmación de la SPEC 34.
- [ ] Con `SIGNUP_TRIAL=card`, el alta pública se comporta como en la SPEC 35.
- [ ] `/registro` no muestra elección de plan ni redirige a Mercado Pago.
- [ ] La portada no menciona tarjeta en la prueba y dice "21 días gratis, sin tarjeta".
- [ ] Sin sesión del dueño ni `X-Platform-Key`, `POST /api/platform/tenants` responde 401.
- [ ] Con sesión del dueño, `POST /api/platform/tenants` responde 201, crea el negocio con sus datos de ejemplo y envía un correo de invitación con un enlace `/n/<slug>/activar?token=…`.
- [ ] Antes de aceptar la invitación, el negocio responde 404 en `GET /api/catalog` y el admin no puede iniciar sesión con ninguna contraseña.
- [ ] `POST /api/platform/tenants` con un correo que ya usó la prueba responde 409 con el mensaje de la SPEC 34, y no crea negocio.
- [ ] Aceptar la invitación con un token válido responde 200; luego el admin entra con su contraseña y el negocio tiene una suscripción `trialing` Pro que termina 21 días después de aceptar.
- [ ] Un token usado, vencido (más de 7 días), revocado o de otro negocio responde 400 `El enlace no es válido o ya venció. Pide uno nuevo al administrador de BookingApp.`
- [ ] "Reenviar invitación" envía un enlace nuevo y el anterior responde 400.
- [ ] El detalle del negocio en `/owner` muestra "Invitación pendiente" con su vencimiento hasta que se acepta, y deja de mostrarlo después.
- [ ] Un negocio con `requiresCard` creado antes de esta spec conserva su comportamiento de la SPEC 35.
- [ ] Al día 22 sin pago, un negocio creado desde `/owner` responde 404 en lo público y 200 en `GET /api/admin/session` (SPEC 32).
- [ ] jest, `test:int`, vitest y e2e en verde; `architecture.spec.ts` en verde (sin imports de infraestructura en `domain` ni `application`).

## Decisions

- **Prueba sin tarjeta para todos:** el dueño prioriza que entrar sea fácil; la tarjeta frenaba el alta. El abuso se contiene con "un correo, una prueba" (SPEC 34).
- **`card` queda como opción de configuración, no se borra:** volver a la tarjeta es cambiar una variable, y los negocios con `requiresCard` siguen dependiendo de ese código.
- **Invitación por correo, no contraseña puesta por el dueño:** el dueño nunca conoce ni transmite claves ajenas.
- **Aceptar la invitación confirma el correo:** quien recibe el enlace demuestra que el correo es suyo; un segundo paso de confirmación sería fricción.
- **Los 21 días corren desde la activación:** un admin que tarda en entrar no pierde días.
- **7 días y no 30 minutos:** la SPEC 42 protege un pedido que la persona acaba de hacer; una invitación llega sin aviso y puede leerse días después.
- **Colección propia `admin_invitations` y no reusar `admin_password_resets`:** distinto vencimiento, distinto efecto (arranca la prueba) y distinto origen; mezclarlas acopla dos reglas.
- **Descartado:** que el dueño elija plan o días al crear (ya existe "Extender prueba"); bloquear también el panel al día 22 (el admin no podría pagar).

## Risks

- **Cambiar el valor por defecto de `SIGNUP_TRIAL`** cambia producción en el próximo deploy: si en producción la variable está definida como `card`, el cambio no ocurre. Revisar la variable en el hosting al desplegar.
- **El correo de invitación falla:** el negocio queda creado con invitación pendiente; la respuesta lo indica (`invitationSent: false`) y el dueño usa "Reenviar invitación". No se deshace el alta.
- **Abuso con varios correos reales:** sin tarjeta, alguien puede crear varias pruebas con correos distintos. Aceptado por el dueño (fuera de alcance desde la SPEC 34).
