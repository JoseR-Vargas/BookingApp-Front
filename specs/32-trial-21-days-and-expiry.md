# SPEC 32 — Prueba gratis de 21 días y negocio no encontrado cuando no se paga

> **Status:** Implementado (2026-11-29)
> **Depends on:** SPEC 21, SPEC 23, SPEC 31
> **Date:** 2026-11-29
> **Objective:** Que todo negocio nuevo tenga 21 días de prueba gratis, y que cuando la prueba termina (o el plan de pago deja de pagarse) sus enlaces públicos respondan "no encontrado" hasta que el dueño pague, sin dejarlo fuera de su panel.

---

## Cómo está hoy

- La prueba dura **14 días o 20 reservas**, lo primero. Al terminar solo se bloquean las **reservas nuevas**: la página pública sigue visible.
- Una suspensión **manual** del dueño de la plataforma responde 403 "Este negocio no está disponible".
- Un plan de pago cancelado (spec 31) solo bloquea reservas nuevas.

## Scope

**Dentro:**

- La prueba dura **21 días** y **sin tope de reservas** (decisión del dueño). Los negocios ya creados conservan su fecha y su tope.
- Un negocio queda **vencido** cuando: no tiene suscripción y su prueba terminó, o su suscripción se lee `canceled` (spec 31).
- Un negocio vencido responde **404 "Negocio no encontrado"** en todo lo **público**: catálogo, disponibilidad, reservas, cancelación, marca y fotos. La página `/n/<slug>` muestra "No encontramos este negocio".
- El **panel del dueño sigue abierto** (`/api/admin/*`, login, plan, pago): sin eso no podría pagar. El aviso de arriba dice que su prueba o su plan terminó y que sus clientes no lo ven.
- Al pagar, el negocio vuelve a responder (hasta 30 s de demora por caché).
- La página principal explica la prueba: "21 días gratis", y que después se elige un plan de pago.

**Fuera:**

- Borrar datos de negocios vencidos.
- La suspensión manual (sigue siendo 403, decisión del dueño de la plataforma).
- Correos de aviso antes de que venza la prueba.
- Prórroga por el usuario (el dueño de la plataforma ya puede extender la prueba).

## Data model

Sin campos nuevos. Cambia `TRIAL_DAYS` (14 → 21) y `newTrial` ya no pone tope de reservas (`bookingQuota: null`). Nuevo puerto en `tenancy`: `TenantAccessGate` (`isOpen(tenant)`), que implementa `billing`.

## Implementation plan

1. Dominio (RED/GREEN): `tenantAccessOf(tenant, subscription, now)` → `open | expired`.
2. `TRIAL_DAYS = 21` y `newTrial` sin tope; actualizar los tests que esperaban 14 y 20.
3. Puerto `TENANT_ACCESS_GATE` + adaptador de `billing` con caché de 30 s por negocio; el middleware lo consulta y responde 404 a lo público de un negocio vencido.
4. Front: `TenantLayout` no oculta `/admin`, `/login` ni `/asistente` aunque el negocio esté vencido; `TrialBanner` explica el vencimiento y sin tope de reservas; la portada habla de 21 días.
5. Docs.

## Acceptance criteria

- [ ] Un negocio nuevo recibe `trialEndsAt` a 21 días y `bookingQuota: null`.
- [ ] Un negocio con la prueba terminada y sin suscripción responde 404 `Negocio no encontrado` en `GET /api/catalog`, `/api/availability` y `POST /api/bookings`.
- [ ] El mismo negocio responde 200 en `GET /api/admin/session` y en `POST /api/admin/subscription/checkout`.
- [ ] Un negocio con suscripción activa, aunque la prueba haya terminado, responde normal.
- [ ] Un negocio con suscripción `canceled` responde 404 en lo público.
- [ ] El negocio por defecto (sin prueba ni suscripción) nunca queda vencido.
- [ ] La portada dice "21 días" y el plan sin pago no se llama "Gratis" para siempre.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **404 y no 403** para lo público: lo pidió el dueño; el visitante no necesita saber por qué.
- **El panel sigue abierto:** un negocio sin acceso al plan no puede pagar.
- **Vencido solo por tiempo o suscripción cancelada:** reutiliza las reglas de la spec 31.
- **Sin tope de reservas:** la prueba dura lo que dice la página.
- **Caché de 30 s:** evita una consulta por pedido; el costo es hasta 30 s de demora al pagar.

## Risks

- Dinero y acceso: un error aquí le oculta el negocio a un cliente que pagó. Mitigación: tests de borde y que `active` siempre abra.
- Los negocios existentes con la prueba ya terminada empezarán a responder 404 al desplegar. Revisar la lista antes.

## What is **not** in this spec

Correos de aviso previos, extensión por el usuario, borrado de datos, cambios al plan Gratis de la tabla (siguen siendo los límites de la prueba).
