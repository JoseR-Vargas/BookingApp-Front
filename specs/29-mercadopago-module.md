# SPEC 29 — Módulo de pagos con Mercado Pago (suscripción mensual, Uruguay)

> **Status:** Implementado (2026-11-28); la suscripción de prueba real en el sandbox de Mercado Pago funciona (verificada por el dueño, 2026-12-17)
> **Depends on:** SPEC 23, SPEC 27
> **Date:** 2026-11-28
> **Objective:** Cobrar los planes `pro` y `negocio` con una suscripción mensual recurrente de Mercado Pago (Uruguay, UYU), en un módulo de backend independiente y reutilizable, con arquitectura hexagonal y principios SOLID.

---

## Por qué existe esta spec

La spec 23 dejó los planes y un único adaptador de prueba (`fake`) detrás del puerto `PaymentGateway`. Para vender hace falta un adaptador real. Además el módulo de pagos debe poder reutilizarse en otros productos: no puede conocer reservas, negocios ni planes concretos.

## Scope

**Dentro:**

- Nuevo módulo backend `payments` (independiente de `billing`): puertos, dominio mínimo y adaptadores. `billing` lo consume; `payments` no importa nada de `billing`.
- Adaptador `MercadoPagoGateway` con **suscripciones (preapproval)**: crear la suscripción y devolver la URL de pago (`init_point`), verificar la firma del webhook, interpretar eventos, pausar y reanudar el cobro.
- Moneda `UYU`. Precios por variables de entorno: `PLAN_PRICE_PRO`, `PLAN_PRICE_NEGOCIO` (entero en UYU).
- Selección del adaptador con `PAYMENT_GATEWAY=mercadopago` (el valor `fake` se conserva para desarrollo y tests).
- Webhook `POST /api/webhooks/payments` ya existente: valida la firma de Mercado Pago (`x-signature` + `x-request-id`) y es **idempotente** (el registro de eventos de la spec 23 se conserva).
- Documento `docs/mercadopago-setup.md` con las instrucciones para el desarrollador: crear la aplicación en Mercado Pago Developers, credenciales de prueba y producción, usuarios de prueba (vendedor y comprador), configurar la URL del webhook y la clave secreta, variables de entorno en Vercel, y cómo probar con tarjetas de prueba.
- Variables: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `PAYMENT_BACK_URL` (a dónde vuelve el cliente tras pagar, dentro de `PUBLIC_APP_URL`).
- Arreglo del arranque: en producción con la pasarela `fake`, el backend no debe caerse por falta de `PAYMENT_WEBHOOK_SECRET`; avisa en el log. Con `mercadopago`, faltar sus credenciales **sí** impide arrancar, con mensaje claro.
- Front: la pestaña "Plan" muestra precios en UYU, lleva al `init_point`, y al volver muestra el estado (activo, pendiente, fallido).

**Fuera:**

- Otras pasarelas reales (el diseño las permite; no se construyen).
- Facturación fiscal (e-factura DGI), impuestos y recibos.
- Reembolsos y disputas desde el panel (se gestionan en Mercado Pago).
- Cobro por uso o precios por región.
- Panel de ingresos del dueño.

## Data model

Sin colecciones nuevas en `payments`: no persiste nada propio. Persisten, como hoy, la suscripción de `billing` y el registro de eventos (idempotencia). Se añade a la suscripción el `externalPaymentId` = id del preapproval (ya existe el campo).

Contrato del puerto (SOLID):

```ts
interface PaymentGateway {            // ya existe; payments lo hereda sin cambiar su forma
  createCheckout(req: CheckoutRequest): Promise<Checkout>;
  verifySignature(rawBody: string, signature: string | undefined): boolean;
  parseEvent(rawBody: string): PaymentEvent | null;
  cancelAtPeriodEnd(externalPaymentId: string): Promise<void>;
  resume(externalPaymentId: string): Promise<void>;
}
```

Si Mercado Pago necesita más datos para verificar la firma (`x-request-id`, id del recurso), se amplía **con un parámetro opcional** (`SignatureContext`), de modo que `FakePaymentGateway` siga válido sin cambios.

## Implementation plan

1. Mover el puerto y los tipos de pago al módulo `payments` y reexportarlos a `billing` sin cambiar su forma. Todos los tests de la spec 23 siguen verdes.
2. **Puertos pequeños (ISP):** `CheckoutCreator`, `WebhookVerifier`, `EventParser`, `RecurringController`; `PaymentGateway` los compone. Los casos de uso de `billing` dependen del puerto mínimo que necesitan (DIP).
3. **Contract test compartido** que toda pasarela debe pasar (Liskov): se ejecuta contra `fake` y contra `MercadoPagoGateway` con un cliente HTTP simulado.
4. `MercadoPagoHttpClient` como puerto propio (`HttpPort`) para poder simular la API sin red; adaptador real con `fetch`, tiempo máximo y reintentos solo en lecturas.
5. `MercadoPagoGateway`: `createCheckout` (preapproval, `auto_recurring` mensual, `currency_id: UYU`, `external_reference` = tenant + plan), `verifySignature` (HMAC-SHA256 del manifiesto `id:<id>;request-id:<rid>;ts:<ts>;`, comparación en tiempo constante, tolerancia de `ts`), `parseEvent` (consulta el recurso por id y lo traduce al `PaymentEvent` del dominio; ignora eventos desconocidos), `cancelAtPeriodEnd` y `resume` (pausar/reanudar el preapproval).
6. Fábrica `selectPaymentGateway` ampliada con `mercadopago` y validación de credenciales al arrancar; corrección del arranque con `fake` en producción.
7. Precios desde el entorno: `PlanPrices` como puerto (`EnvPlanPrices`), leído por el caso de uso de checkout; un precio ausente o no numérico para un plan de pago impide arrancar.
8. Front: precios, estados al volver del pago.
9. `docs/mercadopago-setup.md`, `.env.example`, `deployment.md`.
10. Prueba manual en sandbox con usuarios de prueba y registro de la evidencia en la spec.

## Acceptance criteria

- [ ] `payments` no importa de `billing` (regla de arquitectura comprobada por test).
- [ ] El contract test pasa para `fake` y `mercadopago` (mismo conjunto de casos).
- [ ] Crear el checkout de `pro` devuelve un `init_point` y envía a Mercado Pago `currency_id: UYU`, el monto de `PLAN_PRICE_PRO` y `external_reference` con el negocio y el plan (verificado con el cliente simulado).
- [ ] Un webhook con firma inválida, `ts` fuera de tolerancia o sin cabeceras responde 401 y no cambia nada.
- [ ] Un webhook válido repetido dos veces cambia el estado una sola vez (idempotencia).
- [ ] Un pago aprobado activa el plan; uno rechazado deja el plan anterior y marca el fallo.
- [ ] `PAYMENT_GATEWAY=mercadopago` sin `MERCADOPAGO_ACCESS_TOKEN` o sin secreto impide arrancar con un mensaje que nombra la variable.
- [ ] `PAYMENT_GATEWAY=fake` en producción arranca y escribe un aviso en el log.
- [ ] Faltar `PLAN_PRICE_PRO` o `PLAN_PRICE_NEGOCIO` con la pasarela `mercadopago` impide arrancar.
- [ ] Los tokens de Mercado Pago nunca aparecen en logs ni en respuestas (test).
- [ ] `docs/mercadopago-setup.md` permite a un desarrollador nuevo llegar a un pago de prueba aprobado.
- [ ] Una suscripción de prueba real en sandbox se activa de punta a punta (evidencia anotada).
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Suscripción recurrente (preapproval)** y no pago único: es lo que necesita un SaaS; descartado Checkout Pro mensual manual.
- **Módulo `payments` separado** y sin dependencia de `billing`: reutilizable; `billing` es el cliente.
- **Interfaces pequeñas compuestas** (ISP) y **contract test** (Liskov): una pasarela nueva se enchufa sin tocar los casos de uso (OCP).
- **Adaptador de HTTP como puerto:** el adaptador de Mercado Pago se prueba sin red.
- **Precios por entorno:** se cambian sin desplegar código.
- **UYU:** cuenta de Mercado Pago Uruguay; otra moneda es otra spec.
- **Pausar en vez de cancelar** para `cancelAtPeriodEnd`: en Mercado Pago cancelar una suscripción es irreversible; pausar permite `resume`. A confirmar en sandbox (ver Riesgos).

## Risks

- **Riesgo alto (dinero y seguridad):** la firma del webhook es la única barrera; un error aquí permite activar planes sin pagar. Mitigación: tests de firma inválida/antigua/ausente y revisión independiente.
- Mercado Pago puede cambiar el formato de la firma o de los eventos; el contract test y la consulta del recurso por id lo acotan.
- Los webhooks pueden llegar repetidos o desordenados: idempotencia y consulta del estado real del recurso.
- La pausa/reanudación puede comportarse distinto a lo documentado; se valida en sandbox antes de producción.
- Las credenciales de producción de Mercado Pago exigen que la cuenta esté verificada; es un trámite del dueño.

## What is **not** in this spec

El dashboard del dueño (spec 27), el checklist de primeros pasos (spec 28), otras pasarelas, facturación fiscal, métricas de ingresos.

## Notas de la implementación (2026-11-28)

- Las compras viajan con `metadata` (`tenant`, `plan`) en lugar de campos de billing: el módulo `payments` no conoce planes ni negocios. En Mercado Pago van en `external_reference` como `tenant=sur&plan=pro`.
- `parseEvent` puede devolver una promesa: Mercado Pago solo avisa *qué* cambió y el estado real se consulta a su API.
- Se agregó `GET /api/plans` (público, sin negocio) para que la landing muestre el precio real en UYU; antes mostraba un precio fijo en USD.
- Con la pasarela `fake` en producción el backend arranca, avisa en el log y usa un secreto aleatorio (nunca el secreto público de desarrollo).
- **No verificado:** el pago de punta a punta contra el sandbox real de Mercado Pago (requiere credenciales y usuarios de prueba del dueño). Los campos de la API se tomaron de la documentación oficial; el contrato y el adaptador se probaron contra una API simulada. Seguir `docs/mercadopago-setup.md`, sección 5.
- **Verificado (2026-12-17):** el dueño hizo la suscripción de prueba real en el sandbox de Mercado Pago y funciona de punta a punta.
