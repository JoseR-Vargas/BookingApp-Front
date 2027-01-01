# SPEC 58 — Cada negocio conecta su cuenta de Mercado Pago

> **Status:** Aprobado
> **Depends on:** SPEC 18, SPEC 20, SPEC 23, SPEC 29, SPEC 41, SPEC 60
> **Date:** 2027-01-01
> **Objective:** Que el dueño de cada negocio conecte y desconecte su propia cuenta de Mercado Pago desde el panel, sin copiar credenciales.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-01): "Quiero que cada tenant pueda integrar mercado pago por cada servicio que ofrezca."

El pedido se divide en dos specs. Esta conecta la cuenta. La SPEC 59 la usa para cobrar los servicios al reservar.

La SPEC 29 no alcanza: `MercadoPagoGateway` cobra las suscripciones de BookingApp con un único token global. Aquí cada negocio cobra en su propia cuenta.

Decisiones cerradas con el dueño (2027-01-01):

- Hay una cuenta por negocio. Cada servicio define si cobra online (SPEC 59).
- BookingApp no cobra comisión.
- Está disponible en los planes Pro y Negocio. La prueba gratis lo incluye, porque funciona como Pro.
- Se usan aplicaciones de Mercado Pago nuevas, separadas de la de suscripciones.
- La plataforma acepta negocios de Uruguay y de Argentina, con una aplicación por país. El dueño tiene cuenta de Mercado Pago en los dos.

## Scope

**Dentro:**

- **Panel, Configuración > Cobros:** pestaña nueva, visible solo para el rol `owner`. Muestra uno de estos estados:
  - "Sin conectar", con el botón "Conectar Mercado Pago".
  - "Conectada", con el id de la cuenta, la fecha de conexión y el botón "Desconectar".
  - "Hay que volver a conectar", con el botón "Volver a conectar".
  - "No disponible en tu plan", con un enlace a la pestaña Plan.
  - "No disponible por ahora", cuando el servidor no tiene configurada la aplicación del país del negocio.
- **Conexión con OAuth (`authorization_code`):** el dueño autoriza en Mercado Pago y vuelve al panel.
- **Aplicación según el país del negocio** (SPEC 60). Una cuenta de otro país se rechaza con `409` y el mensaje `La cuenta de Mercado Pago es de otro país. Conecta una cuenta de <país>.`
- **Página de retorno** `/conectar-mercadopago` en el Front. Es una URL fija, la misma para todos los negocios.
- **Tokens cifrados** en la base de datos. No salen en respuestas ni en logs.
- **Renovación diaria** de los tokens que vencen en menos de 30 días.
- **Desconexión:** borra los tokens guardados e indica cómo quitar el permiso desde Mercado Pago.
- **Límite del plan:** `onlinePayments` en `PlanLimits`.
- **Guía** `docs/mercadopago-accounts.md`: crear las dos aplicaciones, configurar las variables y probar con cuentas de prueba.

**Fuera (para otras specs):**

- Cobrar servicios (SPEC 59).
- Comisión de la plataforma.
- Más de una cuenta por negocio, o una por local o profesional.
- Pegar un Access Token a mano.
- Otras pasarelas de pago y otros países.
- Avisar por email que hay que volver a conectar.

## Data model

Módulo nuevo `src/payment-accounts/`, con las capas `domain`, `application` e `infrastructure`.

Colección nueva `payment_accounts`, con un documento por negocio:

```ts
{
  tenantId: ObjectId,               // unique
  country: 'UY' | 'AR',             // the application that issued the tokens
  sellerUserId: string,             // Mercado Pago user_id
  accessToken: string,              // encrypted
  refreshToken: string,             // encrypted
  accessTokenExpiresAt: Date,
  status: 'connected' | 'reconnect_required',
  connectedAt: Date,
  refreshLockedUntil: Date | null,  // only one refresh at a time
}
```

Colección nueva `payment_account_states`, con los intentos de conexión:

```ts
{
  tenantId: ObjectId,
  adminUserId: string,
  stateHash: string,  // SHA-256, unique; the plain value is never stored
  expiresAt: Date,    // 10 minutes, TTL index
}
```

Las dos colecciones se suman a `SCOPED_COLLECTIONS`, para que se borren junto con el negocio.

Convenciones:

- **Cifrado:** AES-256-GCM, con un IV aleatorio por valor. El `tenantId` va como dato autenticado: un token copiado a otro negocio no se puede descifrar.
- **Formato guardado:** `v1:<iv>:<tag>:<ciphertext>`, en base64. La versión permite cambiar la clave más adelante.
- **`state` enviado a Mercado Pago:** `<slug>.<random de 32 bytes>`. La página de retorno usa el slug solo para saber a qué panel volver.

**Dónde vive cada secreto:** las variables de entorno guardan solo las credenciales de la plataforma. Los tokens de cada negocio van cifrados en `payment_accounts`. Sumar un negocio no requiere variables nuevas ni otro despliegue.

Variables de entorno:

| Variable | Valor |
|---|---|
| `MP_CONNECT_UY_CLIENT_ID`, `MP_CONNECT_UY_CLIENT_SECRET` | Aplicación de la cuenta de Uruguay |
| `MP_CONNECT_AR_CLIENT_ID`, `MP_CONNECT_AR_CLIENT_SECRET` | Aplicación de la cuenta de Argentina |
| `MP_CONNECT_REDIRECT_URI` | `https://www.bookingapp.lat/conectar-mercadopago` |
| `PAYMENT_ACCOUNTS_KEY` | 32 bytes en base64 |

`MP_CONNECT_REDIRECT_URI` y `PAYMENT_ACCOUNTS_KEY` son comunes a los dos países, y obligatorias si hay alguna aplicación configurada.

Un país sin sus dos variables queda como "No disponible por ahora", y el otro funciona. Con una configuración incompleta o una clave inválida, el arranque falla y nombra la variable.

API nueva:

| Ruta | Acceso | Respuesta |
|---|---|---|
| `GET /api/admin/payment-account` | `owner` | Estado, `sellerUserId` y `connectedAt` |
| `POST /api/admin/payment-account/authorization` | `owner` | `{ authorizationUrl }` |
| `POST /api/admin/payment-account/connect` | `owner` | Recibe `{ code, state }` y devuelve el estado |
| `DELETE /api/admin/payment-account` | `owner` | Estado `disconnected` |
| `GET /api/payment-accounts/refresh` | `CronSecretGuard` | Cantidad de cuentas renovadas y fallidas |

## Implementation plan

Cada paso lleva sus pruebas, escritas antes que el código.

1. **Validación en sandbox, sin código de producto:** con una aplicación y cuentas de prueba de cada país, confirmar la autorización, la renovación, la conexión de una misma cuenta a dos negocios y cómo leer el país de la cuenta (`site_id`: `MLU` o `MLA`). Anotar el resultado en esta spec. Si OAuth no funciona en alguno de los dos países, se detiene el trabajo y se revisa la spec.
2. **Dominio y cifrado (Back):** modelo de la cuenta, errores, puerto `SecretCipher` y su adaptador AES-256-GCM.
3. **Guardado (Back):** puertos y repositorios en MongoDB y en memoria, con pruebas de contrato compartidas. Alta en `SCOPED_COLLECTIONS`.
4. **Cliente OAuth (Back):** puerto `SellerAuthorizer` y adaptador de Mercado Pago, sobre el `HttpPort` de `payments`, con las credenciales del país. Un adaptador falso sirve para desarrollo y e2e.
5. **Plan (Back):** `onlinePayments` en `plans.ts` y un puerto propio con su adaptador de `billing`, como `BillingReminderPlan`.
6. **Conectar, consultar y desconectar (Back):** casos de uso y rutas del panel. Se suma el bloqueo del cambio de país con una cuenta conectada.
7. **Renovación (Back):** caso de uso, ruta protegida, exclusión en `TenancyModule` y cron diario en `vercel.json`.
8. **Panel (Front):** pestaña `PaymentsTab.jsx` en `ConfigSection.jsx` y su servicio.
9. **Retorno (Front):** ruta `/conectar-mercadopago` en `App.jsx`. Lleva `code` y `state` al panel del negocio, y el panel llama a `connect` con la sesión del dueño.
10. **Documentación y e2e:** guía, `.env.example`, `docs/deployment.md` y un e2e de conexión y desconexión con el adaptador falso.

## Acceptance criteria

- [ ] La validación del paso 1 está anotada en esta spec, con fecha y resultado.
- [ ] Un dueño con plan Pro conecta una cuenta de prueba y el panel muestra "Conectada" con su id.
- [ ] Un negocio de Uruguay usa la aplicación de Uruguay, y uno de Argentina la de Argentina, al conectar y al renovar.
- [ ] Conectar una cuenta argentina a un negocio de Uruguay, o al revés, responde `409` y no guarda nada.
- [ ] Cambiar desde `/owner` el país de un negocio con cuenta conectada responde `409` (SPEC 60).
- [ ] Dos negocios del mismo país conectan cuentas distintas sin cambiar variables de entorno.
- [ ] Sin las variables de Argentina, los negocios de Uruguay conectan su cuenta con normalidad.
- [ ] Un usuario `staff` o `viewer` recibe `403` en las cuatro rutas del panel y no ve la pestaña.
- [ ] Un negocio con plan Gratis recibe `403` al pedir la autorización, y el panel muestra "No disponible en tu plan".
- [ ] Un negocio en período de prueba puede conectar su cuenta.
- [ ] Un `state` vencido, ya usado, alterado, de otro negocio o de otro usuario responde `400` y no guarda ninguna cuenta.
- [ ] De dos pedidos simultáneos con el mismo `state`, solo uno llama a Mercado Pago.
- [ ] Si el dueño rechaza el permiso, vuelve al panel con un mensaje y la cuenta no cambia.
- [ ] En la base de datos, `accessToken` y `refreshToken` no contienen el valor original.
- [ ] Un token cifrado copiado a otro negocio no se puede descifrar.
- [ ] Los tokens, el `code` y el `client_secret` no aparecen en respuestas, errores ni logs.
- [ ] La renovación reemplaza los dos tokens en una sola escritura cuando faltan menos de 30 días.
- [ ] Dos renovaciones simultáneas de una cuenta llaman a Mercado Pago una sola vez.
- [ ] Si Mercado Pago rechaza el `refresh_token`, la cuenta pasa a `reconnect_required`.
- [ ] Un error de red o un `5xx` al renovar no cambia el estado de la cuenta, y se reintenta al día siguiente.
- [ ] Si falla la cuenta de un negocio, las demás se renuevan igual.
- [ ] Desconectar borra los tokens de la base de datos.
- [ ] Sin las variables nuevas, el backend arranca. Con una configuración incompleta, falla y nombra la variable que falta.
- [ ] Las suscripciones de la SPEC 29 funcionan sin cambios.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Sí: una cuenta por negocio.** Una reserva puede combinar servicios. Con una cuenta por servicio, el cliente tendría que pagar varias veces.
- **Sí: OAuth.** El dueño no copia secretos y puede quitar el permiso desde Mercado Pago.
- **No: pegar el Access Token.** Es más simple, pero expone una credencial completa y depende de que se copie bien.
- **Sí: tokens de los negocios en la base de datos, cifrados.** Son datos de cada negocio, cambian al renovarse y no se pueden mantener como variables de entorno.
- **Sí: una aplicación por país.** La documentación consultada no confirma que una aplicación conecte cuentas de otro país, y el dueño tiene cuenta en los dos.
- **Sí: aplicaciones separadas de la de suscripciones.** Un problema con los cobros de los negocios no afecta a las suscripciones.
- **Sí: módulo `payment-accounts` propio.** `payments` no guarda datos ni conoce negocios (SPEC 29), y eso se conserva.
- **Sí: la página de retorno está en el Front.** La conexión se completa con la sesión del dueño y su negocio, sin una ruta pública que guarde tokens.
- **Sí: solo `owner`.** Define a qué cuenta llega el dinero.
- **Sí: renovar por cron diario.** Cubre a los negocios que pasan meses sin cobrar. El plan Hobby de Vercel permite un cron por día.
- **Sí: conservar la cuenta al bajar a Gratis.** Queda sin uso, y vuelve a funcionar al recuperar el plan.

## Risks

| Riesgo | Mitigación |
|---|---|
| OAuth o sus permisos funcionan distinto en Uruguay. La documentación consultada es la de Argentina | El paso 1 lo valida en los dos países antes de escribir código |
| Conectar la misma cuenta a dos negocios invalida los tokens del primero | Se prueba en el paso 1. Si ocurre, se rechaza la segunda conexión con un mensaje |
| Se pierde `PAYMENT_ACCOUNTS_KEY` | Los tokens quedan ilegibles y cada negocio debe volver a conectar. La guía pide guardar la clave fuera de Vercel |
| Falta `CRON_SECRET` en Vercel | La renovación no corre y los tokens vencen a los 180 días. La guía lo incluye como paso obligatorio |
| El proceso se corta entre renovar y guardar | El `refresh_token` anterior ya no sirve. La siguiente renovación marca `reconnect_required` y el panel pide volver a conectar |

## Lo que **no** está en esta spec

- Cobrar servicios al reservar.
- Comisión de la plataforma.
- Varias cuentas por negocio.
- Otras pasarelas.

Cada una, si llega, va en su propia spec.
