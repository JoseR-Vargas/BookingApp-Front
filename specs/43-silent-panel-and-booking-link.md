# SPEC 43 — El panel no suena y la pestaña Compartir muestra el enlace de reservas

> **Status:** Implementado
> **Depends on:** SPEC 07, SPEC 37
> **Date:** 2026-12-18
> **Objective:** Quitar por completo el sonido de notificación del panel de administración y mostrar, en Configuración > Compartir, el enlace principal donde los clientes reservan, además del enlace de turnos libres que ya existe.

---

## Por qué existe esta spec

Dos pedidos del dueño (2026-12-18), al crear su primer negocio:

- **El panel suena sin motivo.** El tono lo genera el código (`src/services/audioService.js`, Web Audio API; no hay ningún archivo de audio). Suena en el primer clic dentro del panel, porque el hook lo usa para "destrabar" el audio del navegador, y por eso sonó al pasar de Plan a Recordatorios. También suena al entrar una reserva nueva. El dueño pidió eliminarlo.
- **El enlace de reservas no se encuentra.** La pestaña Compartir solo muestra el enlace de turnos libres (`/n/<negocio>/disponibilidad`, SPEC 07). El enlace principal, donde el cliente reserva (`/n/<negocio>`), no aparece en ningún lugar del panel y hay que adivinarlo.

Al revisar el código apareció además un error en la misma pestaña: su botón "Abrir" apunta a `/disponibilidad` sin el prefijo del negocio, así que abre la página del negocio por defecto en vez de la del negocio del dueño.

Decisiones cerradas con el dueño (2026-12-18): el sonido se quita todo, sin QR en esta spec y el enlace nuevo vive solo en Compartir.

## Scope

**Dentro:**

- **Quitar el sonido por completo.**
  - Se borran `src/services/audioService.js` y `src/services/audioService.test.js`.
  - `useBookingNotifications` deja de importar el servicio de audio, de escuchar el primer clic, de programar el sonido (y sus temporizadores) y de exponer `needsSoundActivation` y `activateSound`. Mantiene el socket, el contador (`count`, `clearCount`) y `announce`.
  - `Topbar` quita el botón "Activar Sonido" y sus props (`needsSoundActivation`, `onEnableSound`); `Admin.jsx` deja de pasárselas.
  - Siguen igual: la campanita con su contador, el número en el ícono de la app instalada (SPEC 37) y la actualización de la lista al entrar una reserva.
- **Bloque "Enlace de reservas" en Configuración > Compartir**, arriba de todo:
  - Texto breve que dice qué es: la página donde tus clientes eligen servicio y hora.
  - Enlace completo de solo lectura (`https://<dominio>/n/<negocio>`), botón "Copiar enlace" y botón "Abrir" (pestaña nueva).
  - Mismo comportamiento que el enlace actual: seleccionar al enfocar y avisar con un mensaje si no se puede copiar.
- **El enlace de turnos libres** queda debajo, con el título "Turnos libres" y una frase que lo distingue del de reservas. Su formulario no cambia.
- **Corregir "Abrir" del enlace de turnos libres:** usa el prefijo del negocio, igual que el enlace que se muestra.

**Fuera de alcance:**

- Código QR del enlace (otra spec: necesita una librería nueva).
- Mostrar el enlace en el Dashboard, en el checklist de primeros pasos o en otro lugar.
- Cambios en el backend.
- Cambiar el contenido de la página de reservas o de turnos libres.
- Notificaciones con la app cerrada (push) o cualquier otro aviso que reemplace al sonido.
- Cambiar el nombre de la pestaña "Compartir" o el orden de las pestañas.

## Data model

Sin datos persistidos ni endpoints nuevos. Un helper puro arma la ruta de reservas de un negocio:

```js
// src/tenancy/tenant-link.js (se agrega)
// The business that answers when the URL names none (the backend's DEFAULT_TENANT_SLUG).
export const DEFAULT_BUSINESS_SLUG = 'principal';

/** `bookingPath('sur')` -> `/n/sur`; `bookingPath(null)` -> `/n/principal`. */
export const bookingPath = (slug) => `/n/${slug || DEFAULT_BUSINESS_SLUG}`;
```

No sirve `tenantPath(slug, '/')`: para el negocio por defecto devuelve `/`, que es la portada del producto y no la página de reservas.

## Implementation plan

1. **Helper del enlace.** Test (RED) de `bookingPath` para un negocio con slug y para el negocio por defecto; después el helper en `src/tenancy/tenant-link.js`.
2. **Pestaña Compartir.** Tests (RED) en `ShareTab.test.jsx`: aparece el bloque "Enlace de reservas" con `https://<origen>/n/<negocio>`, "Copiar enlace" lo copia, "Abrir" apunta a `/n/<negocio>`; el enlace de turnos libres sigue; su "Abrir" lleva el prefijo del negocio. Después el bloque en `ShareTab.jsx`.
3. **Barra superior sin botón de sonido.** Test (RED): `Topbar` y `Admin` no muestran "Activar Sonido" aunque el navegador bloquee el audio. Se quitan el botón, las props y su cableado.
4. **Quitar el sonido.** Test (RED) del hook: una reserva nueva suma al contador y llama al manejador sin tocar `AudioContext`, y el primer clic no crea ningún contexto de audio. Se limpia `useBookingNotifications`, se borran `audioService.js` y su test, y se ajusta `Admin.test.jsx` (hoy simula `AudioContext`). Un test recorre `src/` y falla si encuentra `AudioContext`, `webkitAudioContext`, `new Audio(` o `audioService` en código de producción.
5. **Cierre.** Correr `npm test` y `npm run build`; la e2e de actualizaciones en vivo y la de cuentas de admin; y una revisión a mano en el navegador: al navegar por el panel no se crea ningún contexto de audio y el enlace de reservas abre la página del negocio.

## Acceptance criteria

- [ ] No existe `src/services/audioService.js` ni su test, y ningún archivo de `src/` (salvo tests) nombra `AudioContext`, `webkitAudioContext`, `new Audio(` o `audioService`.
- [ ] Al hacer clic en cualquier parte del panel no se crea ni se reanuda ningún contexto de audio.
- [ ] Al entrar una reserva nueva, el contador de la campanita sube, la lista se actualiza y no suena nada.
- [ ] La barra superior no muestra "Activar Sonido", ni siquiera cuando el navegador bloquea el audio.
- [ ] El número en el ícono de la app instalada (SPEC 37) sigue funcionando.
- [ ] Configuración > Compartir muestra primero "Enlace de reservas" con `https://<dominio>/n/<negocio>`.
- [ ] "Copiar enlace" copia ese enlace y avisa; si no puede copiar, avisa y el enlace queda visible para copiarlo a mano.
- [ ] "Abrir" abre la página de reservas del negocio del dueño en una pestaña nueva.
- [ ] Para el negocio por defecto (sin prefijo en la URL) el enlace es `/n/principal`, nunca la portada del producto (`/`).
- [ ] El enlace de turnos libres sigue debajo, con el título "Turnos libres", y su botón "Abrir" lleva el prefijo del negocio.
- [ ] Publicar, guardar días y elegir servicios en Compartir funcionan igual que antes.
- [ ] `npm test` y `npm run build` pasan, y las e2e de actualizaciones en vivo y de cuentas de admin pasan.

## Decisions

**Tomadas:**

- **Quitar todo el sonido, no solo el del clic** (dueño, 2026-12-18). Un aviso que suena al entrar una reserva molesta tanto como el del clic cuando el panel queda abierto. El contador y la campanita siguen avisando sin ruido.
- **El enlace de reservas va en Compartir, arriba.** La pestaña ya se llama Compartir y el dueño la señaló. No se duplica en otras pantallas.
- **Ruta `/n/<negocio>` con un helper propio.** `tenantPath` no sirve para esto porque devuelve la portada del producto para el negocio por defecto.
- **Sin QR en esta spec.** Es útil para imprimir y pegar en el local, pero pide una dependencia nueva y su propio juego de pruebas.

**Descartadas:**

- **Un interruptor para silenciar el sonido.** Deja código de audio vivo para algo que el dueño no quiere.
- **Quitar solo el sonido del primer clic.** Resuelve la queja de hoy pero deja un tono que sigue sonando con el panel abierto.
- **Mostrar el enlace también en el Dashboard.** Más pantallas que mantener; Compartir ya está a un clic.

## Risks

- **Slug del negocio por defecto.** Se asume `principal` (el `DEFAULT_TENANT_SLUG` del backend). Un entorno cuyo negocio por defecto se haya creado con otro nombre mostraría un enlace equivocado. Mitigación: los negocios de clientes siempre tienen su slug en la URL y no usan este valor; el negocio por defecto es el tuyo y se llama `principal`.
- **Quien dependía del sonido lo pierde.** Un local con el panel abierto en segundo plano deja de oír las reservas nuevas. Mitigación: la campanita y el número en el ícono siguen; las notificaciones con la app cerrada quedan anotadas para otra spec.
