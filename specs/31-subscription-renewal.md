# SPEC 31 — Renovación de la suscripción: gracia, revisión diaria, aviso de fallo y pestaña Plan rápida

> **Status:** Implementado (2026-11-29)
> **Depends on:** SPEC 23, SPEC 29
> **Date:** 2026-11-29
> **Objective:** Que un negocio que deja de pagar pierda el plan de forma predecible (con un margen de gracia), que lo sepa por correo cuando su cobro falla, que el sistema se corrija solo si se pierde un aviso de Mercado Pago, y que la pestaña Plan cargue con una sola petición.

---

## Por qué existe esta spec

Mercado Pago cobra solo cada mes con la tarjeta que el cliente autorizó. Pero hoy el plan solo cambia cuando **llega un aviso** (webhook):

- Si el aviso de baja nunca llega, un negocio sin pagar queda "activo" para siempre.
- El estado "pago pendiente" no termina nunca solo.
- El cliente no recibe ningún correo cuando su cobro falla.
- La pestaña Plan hace dos peticiones autenticadas que repiten el mismo trabajo (sesión, usuario, plan, conteos).

## Scope

**Dentro:**

1. **Regla de tiempo (dominio):** una suscripción `active` cuyo período terminó hace **más de 1 día** se lee como `past_due`; con **más de 11 días** se lee como `canceled`. El día de margen cubre el retraso normal del cobro y el aviso; los 11 días cubren los reintentos de Mercado Pago (hasta 4 en 10 días). `past_due` sigue aceptando reservas; `canceled` no.
2. **Revisión diaria:** un trabajo programado consulta a Mercado Pago el estado real de las suscripciones que vencen pronto o ya vencieron, y aplica lo que falte (extender el período si ya se cobró, cancelar si se dio de baja). Reutiliza el mismo camino que el webhook (idempotente).
3. **Aviso de fallo:** cuando un cobro rechazado hace pasar al negocio a `past_due` por primera vez, se envía un correo a los dueños del negocio con qué pasó y qué hacer. Un solo correo por fallo, no uno por reintento.
4. **Pestaña Plan con una sola petición:** el estado del plan ya viaja en `GET /api/admin/session`; los precios salen del `GET /api/plans` público (sin autenticación, sin negocio, cacheable).

**Fuera:**

- Cambiar de plan con una suscripción en curso (upgrade/downgrade con prorrateo).
- Reembolsos y disputas.
- Reenviar el aviso de fallo más de una vez, o avisos por otros canales.
- Mover el backend a un host con proceso vivo (sigue siendo serverless en Vercel).

## Data model

Sin colecciones nuevas. Cambia una función pura (`effectiveStatus`) y se agrega al puerto de pagos una consulta de estado:

```ts
interface RecurringController {
  // ya existen: cancelAtPeriodEnd(id), resume(id)
  statusOf(externalPaymentId: string): Promise<{
    status: 'active' | 'paused' | 'canceled' | 'pending';
    metadata: Record<string, string>;   // lo que billing puso al contratar
    nextPaymentDate: Date | null;
  }>;
}
```

Constantes de dominio (`billing.constants.ts`): `LATE_AFTER_DAYS = 1`, `CANCEL_AFTER_DAYS = 11`.

## Implementation plan

1. RED/GREEN: `effectiveStatus` con las dos ventanas; tests de borde (justo antes, justo después).
2. Puerto `statusOf` + adaptadores (`fake`, `mercadopago`) + prueba de contrato.
3. Caso de uso `ReconcileSubscriptions` sobre el camino común del webhook; endpoint `GET /api/billing/reconcile` protegido con `CRON_SECRET`; entrada `crons` en `vercel.json` del backend (diaria).
4. Puerto `PaymentFailureNotifier` + adaptador de correo; el caso de uso de eventos lo llama solo en la transición a `past_due`.
5. Front: la pestaña Plan usa `/api/plans` para precios y deja de pedir `/api/admin/subscription`; `GET /api/plans` con `Cache-Control`.
6. Documentar en `docs/billing.md` y `docs/mercadopago-setup.md` (variable `CRON_SECRET`).

## Acceptance criteria

- [ ] Una suscripción activa con el período terminado hace 12 horas se lee `active`; hace 2 días, `past_due`; hace 12 días, `canceled`.
- [ ] `past_due` acepta reservas nuevas; `canceled` las rechaza con el mensaje de suscripción terminada.
- [ ] `GET /api/billing/reconcile` responde 401 sin `Authorization: Bearer <CRON_SECRET>` o sin `CRON_SECRET` configurada, y 200 con el secreto correcto.
- [ ] Con Mercado Pago pretendido: una suscripción vencida que Mercado Pago ya cobró (nueva `next_payment_date`) se extiende; una dada de baja se cancela; una que Mercado Pago no conoce no rompe el resto de la corrida.
- [ ] Ejecutar la revisión dos veces seguidas cambia el estado una sola vez.
- [ ] Un cobro rechazado que lleva a `past_due` envía un correo a cada dueño activo; un segundo rechazo del mismo ciclo no envía otro; un cobro aprobado no envía nada.
- [ ] La pestaña Plan hace una sola petición autenticada (`/api/admin/session`) y muestra los precios.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Ventanas de 1 y 11 días:** salen de la documentación de Mercado Pago (reintentos: 4 en una ventana de 10 días; baja automática tras 3 cuotas rechazadas). Son constantes, no variables: cambiarlas es una decisión de producto.
- **El estado se calcula al leer, y la revisión diaria lo persiste:** así un aviso perdido no deja a un negocio gratis para siempre, y la revisión no es lo único que corta el acceso.
- **La revisión reutiliza el camino del webhook:** una sola regla para aplicar eventos, con idempotencia por id.
- **`CRON_SECRET`:** Vercel envía ese valor como `Authorization: Bearer` a los trabajos programados; el endpoint falla cerrado sin él.
- **Correo solo en la transición a `past_due`:** evita avisar en cada reintento.

## Risks

- Dinero y acceso (item 1 y 2): una ventana mal calculada corta el servicio a quien sí pagó. Mitigación: tests de borde y la revisión consulta el estado real antes de cancelar por tiempo.
- El plan de Vercel puede limitar los trabajos programados (diario alcanza).
- La revisión corre dentro del límite de 10 s de la función: procesa un máximo de 25 suscripciones por corrida, las más vencidas primero.

## What is **not** in this spec

Prorrateo, reembolsos, cambio de tarjeta desde el panel, mover el backend de host, el paquete reutilizable de pagos.
