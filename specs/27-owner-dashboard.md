# SPEC 27 — Dashboard del dueño, aparte del panel de negocio

> **Status:** Implementado (2026-11-28)
> **Depends on:** SPEC 20, SPEC 25
> **Date:** 2026-11-28
> **Objective:** Sacar la gestión de negocios del panel de cada negocio y ponerla en un dashboard propio (`/owner`) donde solo entra el dueño del producto, con usuario y contraseña propios; y que la raíz del dominio muestre la landing del SaaS, no un negocio.

---

## Por qué existe esta spec

Hoy la sección "Negocios" vive dentro del panel `/admin` de cada negocio y se protege con una clave de plataforma guardada en el navegador. Un cliente que crea su negocio ve esa opción, y la raíz `bookingapp.lat` sirve el negocio "principal". El producto es reutilizable: ningún negocio debe ver ni saber de los demás.

## Scope

**Dentro:**

- Ruta `/owner` (y `/owner/negocios`) en el front: layout propio, sin ningún enlace desde el panel de un negocio ni desde las páginas públicas.
- Login del dueño con **email y contraseña propios**, sesión por cookie `HttpOnly` (mismo mecanismo que los admins de negocio, cookie distinta: `owner_session`).
- Módulo backend que gestiona la cuenta del dueño, con puertos y adaptadores (repositorio, hasheador de contraseña, sesiones) reutilizando los de `auth` donde existan.
- Alta de la primera cuenta de dueño **sin endpoint público**: un script `npm run owner:create -- <email>` que pide la contraseña por entrada estándar.
- Mover la pantalla de "Negocios" (listar, ver, borrar con confirmación) de `/admin/negocios` a `/owner/negocios`; quitar la opción "Negocios" del menú del panel de negocio y la ruta `/admin/negocios`.
- Los endpoints `/api/platform/*` pasan a exigir la sesión del dueño. La clave `X-Platform-Key` queda solo como credencial de scripts (se mantiene, no se quita).
- La raíz `/` muestra la landing del SaaS (`SaasSite`); el negocio por defecto pasa a `/n/principal`. `/saas` redirige a `/`.

**Fuera (no se hace aquí):**

- Roles de dueño múltiples o invitar a otros dueños (hay un solo dueño).
- Recuperar contraseña por correo (el script `owner:create` también sirve para reponerla).
- Métricas, ingresos o facturación en el dashboard (spec 29 aporta los datos; la pantalla es otra spec).
- Subdominio aparte (`admin.bookingapp.lat`): decisión descartada, ver Decisiones.

## Data model

Colección `owner_users` (sin `tenantId`: el dueño es de la plataforma):

```ts
OwnerUser { id, email (único, minúsculas), passwordHash, createdAt }
OwnerSession { tokenHash, ownerId, expiresAt }   // colección owner_sessions, TTL
```

Sin migración: son colecciones nuevas.

## Implementation plan

1. Dominio y puertos del módulo `owner-auth`: `OwnerUserRepository`, `OwnerSessionStore`, reutilizar `PasswordHasher`. Casos de uso `LoginOwner`, `LogoutOwner`, `GetOwnerSession`, `CreateOwner`. Tests con adaptadores en memoria.
2. Adaptadores Mongoose + controlador `POST/DELETE/GET /api/owner/session`, cookie `owner_session` (`Secure` según `isSecureRequest`), límite de intentos por IP.
3. Guard de dueño que acepta la cookie `owner_session` **o** `X-Platform-Key`; aplicarlo a `/api/platform/*`. Los tests existentes de platform siguen pasando con la clave.
4. Script `owner:create`.
5. Front: `OwnerLogin`, `OwnerLayout`, `OwnerBusinesses` (la pantalla actual movida), ruta protegida `RequireOwner`.
6. Quitar "Negocios" de `/admin` (menú y ruta). Cambiar `/` a la landing, `/saas` → `/`, el negocio por defecto a `/n/principal`; actualizar enlaces y e2e.
7. Actualizar docs (`deployment.md`: crear el dueño en producción) y `.env.example`.

## Acceptance criteria

- [ ] `GET /owner` sin sesión muestra el login del dueño; con credenciales correctas entra a `/owner/negocios`.
- [ ] Un admin de negocio logueado **no** puede abrir `/owner` ni llamar `/api/platform/tenants` con su cookie (401).
- [ ] El menú y las rutas de `/admin` y `/n/:slug/admin` no contienen "Negocios".
- [ ] No existe ningún enlace a `/owner` en el front público ni en el panel de negocio (test que recorre el código).
- [ ] `/api/platform/*` responde 401 sin sesión ni clave, 200 con sesión de dueño, 200 con `X-Platform-Key`.
- [ ] La contraseña se guarda hasheada; la cookie es `HttpOnly`, `SameSite=Lax` y `Secure` bajo HTTPS.
- [ ] Tras 5 intentos fallidos desde una IP el login responde 429.
- [ ] `/` muestra la landing del SaaS; `/n/principal` muestra el negocio principal; `/saas` redirige a `/`.
- [ ] `npm run owner:create` crea el dueño y rechaza un email repetido.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Ruta `/owner` en la misma app** (no subdominio ni proyecto aparte): mismo deploy y misma cookie de primera parte vía el proxy; el aislamiento lo da la autenticación, no la URL. Descartados: subdominio (CORS y dominio extra) y proyecto aparte (doble mantenimiento).
- **Usuario y contraseña propios** en lugar de la clave guardada en el navegador: sesión revocable y sin secreto en `sessionStorage`.
- **La clave de plataforma se conserva** para scripts y como respaldo; no se reabre.
- **Sin endpoint de alta pública** del dueño: un registro abierto sería una puerta a la plataforma.
- **La raíz pasa a la landing**: ningún negocio queda expuesto en la raíz.

## Risks

- Cambia la URL pública del negocio principal (`/` → `/n/principal`): los enlaces ya compartidos de ese negocio dejan de apuntar a él. Mitigación: avisar antes de desplegar.
- Si el dueño pierde la contraseña, se repone con el script y acceso al servidor.

## What is **not** in this spec

Cobros, planes de pago, el módulo de Mercado Pago (spec 29), el asistente de primeros pasos (spec 28), recuperación de contraseña por correo.
