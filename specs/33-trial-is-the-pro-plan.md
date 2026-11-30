# SPEC 33 — La prueba gratis es el plan Pro por 21 días

> **Status:** Implementado (2026-11-30)
> **Depends on:** SPEC 23, SPEC 31, SPEC 32
> **Date:** 2026-11-29
> **Objective:** Que un negocio nuevo pruebe 21 días con exactamente los beneficios del plan Pro (12 profesionales, 2 locales, 500 reservas al mes, página pública y recordatorios), y que la portada y el panel muestren los precios de los planes de pago.

---

## Cómo está hoy

- Un negocio nuevo tiene una prueba de 21 días **sin ninguna suscripción**: ningún límite de plan lo gobierna (sin tope de reservas, sin tope de profesionales), y la portada le promete los límites del plan Gratis (1 profesional, 50 reservas, sin página pública).
- La portada no muestra el precio de Pro y Negocio cuando el backend no tiene `PLAN_PRICE_PRO` y `PLAN_PRICE_NEGOCIO` (caso de un entorno local sin esas variables).

## Scope

**Dentro:**

- Al crear el negocio se crea una **suscripción `trialing` del plan Pro** que termina a los 21 días. Así los límites de Pro se aplican con el mismo código que ya los hace cumplir: 12 profesionales, 2 locales, **500 reservas al mes**, página pública y recordatorios.
- Una suscripción `trialing` cuyo período terminó se lee `canceled` (sin margen de gracia: no hay cobro que reintentar) y, por la spec 32, el negocio deja de verse en lo público.
- Al pagar un plan, la suscripción pasa a `active` con el plan elegido (el mecanismo de la spec 23).
- La tarjeta "Prueba gratis" de la portada muestra los beneficios de Pro y dice "Los mismos beneficios del plan Pro, por 21 días". Las tarjetas Pro y Negocio muestran su precio en pesos uruguayos.
- En la pestaña Plan: durante la prueba se ve "Pro · En prueba", los días que quedan, y **"Contratar Pro"** y "Contratar Negocio". No aparece "Cancelar al final del período" (no hay nada que cancelar).
- El aviso de arriba del panel deja de decir que la prueba terminó cuando el negocio ya paga.
- El `.env` local documenta `PLAN_PRICE_PRO` y `PLAN_PRICE_NEGOCIO`.

**Fuera:**

- Negocios creados antes de esta spec: conservan su prueba sin suscripción.
- Cobrar el plan elegido al final de la prueba de forma automática (no se guarda tarjeta en la prueba; ver spec 34).
- Conservar los días de prueba que sobran al pagar antes de tiempo (al pagar, el período lo fija Mercado Pago).
- Cambiar los límites del plan Pro.

## Data model

Sin colecciones nuevas. Cada negocio nuevo recibe un documento en `subscriptions` con `planId: 'pro'`, `status: 'trialing'`, `currentPeriodEnd: trialEndsAt` y `externalPaymentId: null`. `tenants.trialEndsAt` se mantiene (la spec 32 y el aviso lo leen).

## Implementation plan

1. RED/GREEN: `effectiveStatus` lee `canceled` una suscripción `trialing` vencida; ajustar el test de la spec 31 que decía lo contrario.
2. Caso de uso `StartTrialPlan` en `billing` (usa `startTrialing` y el repositorio de suscripciones); puerto `TrialPlanStarter` en `signup` y su adaptador; el alta lo llama dentro del negocio nuevo. Si falla, el alta se compensa como los demás pasos.
3. Front: portada (beneficios de Pro en la prueba, precios), pestaña Plan (en prueba, botones de contratar, sin cancelar), aviso del panel.
4. `.env.example` y docs.

## Acceptance criteria

- [ ] Un negocio recién creado tiene una suscripción `trialing` del plan Pro que termina a los 21 días.
- [ ] Un negocio en prueba no puede crear un profesional 13 ni un local 3, y recibe el error de límite del plan Pro.
- [ ] Un negocio en prueba acepta 500 reservas en el mes y rechaza la 501 con el mensaje del límite.
- [ ] La prueba vencida deja el negocio cerrado en lo público (404) sin período de gracia.
- [ ] Pagar durante la prueba deja el plan `active` con el plan elegido.
- [ ] La pestaña Plan en prueba muestra "Pro · En prueba", "Contratar Pro" y "Contratar Negocio", y no muestra "Cancelar al final del período".
- [ ] La portada muestra los beneficios de Pro en la tarjeta de prueba y los precios de Pro y Negocio.
- [ ] Un negocio con plan activo no ve el aviso de "prueba terminó".
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **La prueba es una suscripción, no una regla aparte:** los límites ya existen y se cumplen en un solo lugar; una regla paralela se desincroniza.
- **Plan Pro, sin tarjeta:** el dueño lo pidió: "los mismos beneficios de un plan Pro, solo por 21 días".
- **Sin gracia al vencer la prueba:** no hay un cobro que Mercado Pago reintente.
- **Los negocios antiguos no se tocan:** migrarlos cambiaría límites a quien ya los tiene.

## Risks

- Dinero y acceso: la prueba ahora aplica límites de Pro a los negocios nuevos. Mitigación: los límites de Pro son más amplios que los que ya prometía la portada.
- Pagar antes de terminar la prueba hace perder los días sobrantes. Se avisa en la pestaña Plan.

## What is **not** in this spec

Verificación del correo y una prueba por correo (spec 34), cobro automático al terminar la prueba, migración de negocios antiguos.
