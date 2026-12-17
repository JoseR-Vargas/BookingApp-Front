# SPEC 35 — La prueba gratis la maneja Mercado Pago, con tarjeta

> **Status:** Implementado (2026-12-01); el pago de prueba real con `free_trial` funciona (verificado por el dueño, 2026-12-17); e2e completo en verde (98/98, 2026-12-17, front e0de7c6 + back 26cf067)
> **Depends on:** SPEC 29, SPEC 31, SPEC 32, SPEC 33, SPEC 34
> **Date:** 2026-12-01
> **Objective:** Reemplazar la prueba sin tarjeta por la prueba gratis de 21 días de Mercado Pago: el cliente elige Pro o Negocio, autoriza su tarjeta sin pagar nada, y al día 22 Mercado Pago cobra solo.

---

## Por qué existe esta spec

El dueño decidió (2026-12-01) reemplazar la prueba sin tarjeta, que el cliente podía repetir con otros correos, por la de Mercado Pago. Una tarjeta es la barrera más difícil de burlar, y la conversión de prueba a pago deja de depender de que el cliente vuelva a pagar a mano.

Verificado con la API real de Mercado Pago (2026-12-01): `POST /preapproval` acepta `auto_recurring.free_trial = { frequency: 21, frequency_type: "days" }` y responde `first_invoice_offset: 21`.

## Scope

**Dentro:**

- **Alta:** el formulario pide además el plan (Pro o Negocio). Al crear el negocio, el backend crea la suscripción en Mercado Pago con `free_trial` de 21 días y devuelve el `checkoutUrl`; el front manda al cliente allí. En Mercado Pago autoriza la tarjeta; no se cobra nada.
- **El negocio abre cuando Mercado Pago confirma:** mientras no haya suscripción autorizada, el negocio queda cerrado a lo público (404), con el panel abierto y un aviso "Elige tu plan para empezar tu prueba" con un botón al plan.
- **Estados:** suscripción autorizada sin ningún cobro → `trialing` hasta la fecha del primer cobro; cobro aprobado → `active`; cobro rechazado → `past_due` y las ventanas de la spec 31; baja → `canceled`.
- **Cancelar la prueba:** el botón existente de cancelar la suscripción la pausa en Mercado Pago, así no se cobra; sigue siendo reversible con "Reanudar".
- **El mismo flujo en el panel:** un negocio sin plan que nunca usó la prueba ve "Probar 21 días gratis" en Pro y Negocio, y el pago lleva el `free_trial`.
- **Un solo correo por prueba:** se conserva el registro de la spec 34 y el rechazo de correos desechables; deja de pedirse confirmar el enlace del correo (la tarjeta lo reemplaza).
- **Configuración:** `SIGNUP_TRIAL` = `card` (por defecto) | `email` (la prueba sin tarjeta de las specs 33 y 34) | `off` (desarrollo y tests). `EMAIL_VERIFICATION=off` sigue valiendo como `off`.
- **Portada:** "Probar 21 días gratis" aclara que se pide una tarjeta y que no se cobra hasta el día 22; se puede cancelar antes.

**Fuera:**

- Cambiar de plan durante la prueba (prorrateo).
- Un mes gratis sin tarjeta como alternativa.
- Cobrar la primera cuota antes de la prueba.
- Negocios ya creados: conservan su prueba sin tarjeta.

## Data model

Sin colecciones nuevas.

- `tenants.requiresCard?: boolean` (`true` en negocios nacidos con la prueba con tarjeta). Ausente = comportamiento anterior.
- `CheckoutRequest.trialDays?: number` (en `payments`), enviado como `free_trial` a Mercado Pago.
- `PublicPlan.autoRenew: boolean` (suscripción con medio de pago en la pasarela: `externalPaymentId !== null`).
- `GET /api/admin/session` agrega `planRequired: boolean` (`requiresCard` sin suscripción).
- `POST /api/signup` acepta `planId` y responde también `checkoutUrl` cuando pudo crearlo.

## Implementation plan

1. RED/GREEN: reglas de dominio. `tenantAccessOf` con `requiresCard` sin suscripción → cerrado. `effectiveStatus`: una prueba con suscripción en la pasarela (`externalPaymentId`) tiene las mismas ventanas de gracia que `active` (el cobro tarda); la prueba sin pasarela sigue cerrando de inmediato.
2. `payments`: `trialDays` en el puerto y en el adaptador de Mercado Pago (`free_trial`); un `preapproval` autorizado sin cobros se interpreta como `subscription.trial_started`; con cobros, `payment.succeeded`.
3. `billing`: `StartCheckout` agrega `trialDays: 21` a un negocio con `requiresCard` y sin suscripción; `GET /api/admin/session` agrega `planRequired`; `PublicPlan.autoRenew`.
4. `signup`: política de modo; alta en modo `card` (sin fechas de prueba, `requiresCard`, sin enlace de correo) que pide el checkout y no falla si la pasarela falla.
5. Front: elegir plan en el alta y redirigir; aviso `planRequired`; pestaña Plan con prueba con tarjeta; portada.
6. Docs, `.env.example`, e2e.

## Acceptance criteria

- [ ] El alta con `planId: "pro"` responde 201 con un `checkoutUrl` de Mercado Pago, y la suscripción pedida lleva `free_trial` de 21 días y el monto del plan.
- [ ] Hasta que Mercado Pago autoriza, el negocio responde 404 en lo público y 200 en el panel, y la sesión dice `planRequired: true`.
- [ ] Un aviso de suscripción autorizada sin cobros deja el plan `trialing` hasta la fecha del primer cobro; el primer cobro aprobado lo deja `active`; un cobro rechazado lo deja `past_due`.
- [ ] La prueba con tarjeta no se cierra en el instante del primer cobro: conserva la gracia de un día.
- [ ] Si la pasarela falla en el alta, el negocio se crea igual, sin `checkoutUrl`, y el panel pide elegir plan.
- [ ] Un negocio sin plan que ya tuvo suscripción no recibe `free_trial`.
- [ ] Con `SIGNUP_TRIAL=email` y `off` el comportamiento es el de las specs 33 y 34.
- [ ] La portada pide la tarjeta de forma explícita y no dice "sin tarjeta".
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Modo por variable, no código nuevo en lugar del viejo:** el desarrollo y los tests no pueden pasar por una tarjeta; el modo `email` queda como respaldo.
- **El alta no falla si Mercado Pago falla:** perder una alta por un error de la pasarela es peor que pedir elegir el plan desde el panel.
- **Se conserva el registro de correos:** un correo, un negocio.
- **`free_trial` en la suscripción sin plan asociado:** es la que ya usamos; no se agrega un plan de Mercado Pago que mantener.
- **El primer cobro tiene gracia:** Mercado Pago cobra a lo largo del día.

## Risks

- Dinero y acceso (items 1 y 2): una interpretación equivocada del aviso abre o cierra mal el negocio.
- En producción, antes de cobrar de verdad hay que pasar a las credenciales de producción de Mercado Pago.
- Hasta que el cliente autoriza la tarjeta, su negocio está cerrado: quien abandona el pago queda con el panel pero sin clientes.
- Los avisos de Mercado Pago pueden llegar con retraso: el panel avisa que está confirmando.

## What is **not** in this spec

Cambios de plan, descuentos, un mes gratis sin tarjeta, migración de negocios antiguos, el paquete reutilizable de pagos.

## Verificación

- **2026-12-17:** el dueño hizo el pago de prueba real con `free_trial` en Mercado Pago y funciona.
- **2026-12-17:** e2e completo en verde (98/98, 2026-12-17, front e0de7c6 + back 26cf067).
