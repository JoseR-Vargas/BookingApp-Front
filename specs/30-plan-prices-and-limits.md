# SPEC 30 — Precios en pesos uruguayos y más profesionales en los planes de pago

> **Status:** Implementado (2026-11-29)
> **Depends on:** SPEC 23, SPEC 29
> **Date:** 2026-11-29
> **Objective:** Fijar los precios de los planes de pago en pesos uruguayos (Pro $410, Negocio $610 por mes) y subir los profesionales incluidos (Pro 12, Negocio 20).

---

## Scope

**Dentro:**

- Plan **Pro**: 12 profesionales (antes 3). Locales, reservas, página pública y recordatorios no cambian.
- Plan **Negocio**: 20 profesionales (antes 10), para que siga siendo el plan mayor.
- Precios mensuales en UYU: Pro **410**, Negocio **610**. Son configuración (`PLAN_PRICE_PRO`, `PLAN_PRICE_NEGOCIO`), no código.
- Los límites se muestran igual en el backend, en el panel (pestaña Plan), en la landing y en la documentación.
- Valores de ejemplo de `.env.example`, `docs/mercadopago-setup.md` y e2e actualizados.

**Fuera:**

- Cambiar el plan Gratis.
- Otras monedas o precios por región.
- Descuentos, anuales o pruebas gratis del plan.
- Credenciales de Mercado Pago (están en la spec 29; se cargan en Vercel, nunca en el repo).

## Data model

Sin datos nuevos. Cambian dos constantes de `PLANS` (`limits.professionals`) y dos variables de entorno en producción.

Efecto en negocios existentes: quien está en Pro o Negocio gana capacidad; nadie pierde nada.

## Implementation plan

1. Test (RED): `plans.spec.ts` espera 12 y 20 profesionales; luego cambiar `plans.ts`.
2. Reflejar en el front (`billing/plans.js`) y en los tests que dependían de 3 o 10.
3. Ejemplos de precios en `.env.example`, guía de Mercado Pago y env del e2e.
4. Variables en Vercel: `PLAN_PRICE_PRO=410`, `PLAN_PRICE_NEGOCIO=610`.

## Acceptance criteria

- [ ] `planById('pro').limits.professionals` es 12 y `planById('negocio').limits.professionals` es 20.
- [ ] `GET /api/plans` devuelve esos límites y los precios configurados.
- [ ] La landing y la pestaña Plan muestran 12 y 20 profesionales y `$ 410 UYU` / `$ 610 UYU` con esas variables.
- [ ] Un negocio Pro puede crear 12 profesionales y el 13.º recibe el error de límite que nombra el plan que lo resuelve.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Pro $410 y Negocio $610:** el pedido decía "$10, que serían 410 pesos": se interpretó como 10 USD ≈ 410 UYU. Si el precio buscado era otro, cambia la variable, no el código.
- **Negocio sube a 20 profesionales:** con Pro en 12, dejar Negocio en 10 lo haría peor que el plan inferior. Decisión confirmada por el dueño.
- **Precios en variables de entorno:** se cambian sin desplegar código.

## Risks

- El precio de Mercado Pago queda fijado en cada suscripción al crearla: cambiar la variable no modifica las ya creadas, solo las nuevas.

## What is **not** in this spec

Credenciales, webhook y pago de prueba (spec 29), otros planes, facturación fiscal.
