# SPEC 34 — Correo verificado y una sola prueba por correo

> **Status:** Implementado (2026-11-30); e2e completo en verde (98/98, 2026-12-17, front e0de7c6 + back 26cf067)
> **Depends on:** SPEC 21, SPEC 32, SPEC 33
> **Date:** 2026-11-30
> **Objective:** Que cada persona pueda hacer la prueba gratis una sola vez, confirmando su correo, para que no cree un negocio nuevo cada 21 días y evite pagar.

---

## Por qué existe esta spec

Con la prueba de 21 días, quien no quiere pagar puede crear otro negocio con otro correo, o con el mismo. Se decidió verificar el correo (decisión del dueño): es gratis, sin tarjeta y frena el abuso casual.

## Scope

**Dentro:**

- **Una prueba por correo:** el correo se compara en forma canónica: minúsculas y, en Gmail y Googlemail, sin puntos ni `+alias`. Un correo canónico ya usado en una prueba no puede crear otro negocio, aunque el primero se haya borrado o vencido. El alta responde 409 "Ese correo ya usó la prueba gratis. Entra a tu negocio o elige un plan."
- **Correo verificado:** el alta envía un enlace de confirmación válido 48 horas. Hasta confirmarlo, el negocio **no abre a lo público** (404, como un negocio vencido) y el panel muestra "Confirma tu correo", con botón para reenviar el enlace. Pagar un plan no exige verificar.
- **Los 21 días se cuentan desde que se confirma el correo**, no desde el alta.
- Endpoints: `GET /api/signup/verify?token=...` (confirma y manda al panel) y `POST /api/admin/email/resend` (reenvía, máximo 3 por hora).
- Dominios de correo descartables conocidos (lista corta en código) se rechazan.
- El registro de correos usados vive aparte de los negocios, para que borrar un negocio no libere el correo.

**Fuera:**

- Verificar teléfono, RUT o tarjeta (descartados por el dueño).
- Detectar a quien usa varios correos distintos de verdad.
- Verificar el correo de las reservas de los clientes finales.
- Negocios ya creados: quedan como están (verificados).

## Data model

Colección nueva `trial_emails` (sin `tenantId`; no se borra con el negocio):

```ts
TrialEmail { canonicalEmail (único), firstTenantSlug, claimedAt }
```

En `tenants`: `emailVerifiedAt: Date | null` y `verifyTokenHash: string | null`, `verifyExpiresAt: Date | null`. El token real solo viaja en el correo; se guarda su hash SHA-256. Negocios existentes: `emailVerifiedAt` nulo se trata como verificado si `createdAt` es anterior a esta spec (sin migración de datos: la regla lo decide).

## Implementation plan

1. RED/GREEN: `canonicalEmail()` con tests (Gmail con puntos, `+alias`, mayúsculas, dominios otros).
2. Puerto `TrialEmailRegistry` (`claim(canonical, slug)` devuelve false si ya existía) + adaptador Mongo con índice único + adaptador en memoria; el alta reclama antes de crear el negocio y lo libera si el alta falla.
3. Dominio: `emailVerificationOf(tenant, now)`; el puerto de acceso (spec 32) cierra lo público de un negocio sin verificar, salvo el panel.
4. Casos de uso `VerifyEmail` y `ResendVerification`; plantilla de correo; `trialEndsAt` y la suscripción de prueba se fijan al confirmar.
5. Front: página `/verificar`, aviso "Confirma tu correo" con reenvío, mensaje del 409 en el alta.
6. Docs y e2e.

## Acceptance criteria

- [ ] `Ana.Perez+a@gmail.com` y `anaperez@gmail.com` son el mismo correo canónico; `a@empresa.com` y `A@Empresa.com` también.
- [ ] Un segundo alta con el mismo correo canónico responde 409 con el mensaje de arriba y no crea negocio ni filas sueltas.
- [ ] Borrar el negocio no libera el correo.
- [ ] Un negocio sin verificar responde 404 en lo público y 200 en el panel.
- [ ] El enlace válido verifica y fija los 21 días desde ese momento; uno vencido o inventado responde 400 sin verificar nada.
- [ ] El reenvío invalida el enlace anterior y se limita a 3 por hora.
- [ ] Un dominio descartable se rechaza en el alta.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Correo canónico:** los alias de Gmail son la burla más fácil; se cierran.
- **El registro vive aparte del negocio:** si no, borrar el negocio libera la prueba.
- **Los días corren desde la confirmación:** quien no confirma no gasta su prueba.
- **Token en hash, expira a las 48 h:** un volcado de la base no sirve para verificar.

## Risks

- Seguridad (item 2): el enlace de verificación es una credencial de un solo uso. Mitigación: hash, expiración, comparación en tiempo constante y un solo uso.
- Quien usa muchos correos reales no se detiene aquí; es el límite aceptado de la opción elegida.
- Si el correo no llega (la cuenta de envío no está configurada), el negocio queda cerrado. Mitigación: aviso claro y reenvío.

## What is **not** in this spec

Verificar teléfono o tarjeta, bloqueo por IP o dispositivo, verificación de los clientes finales.
