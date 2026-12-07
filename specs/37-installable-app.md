# SPEC 37 — La app se instala en el celular (PWA) y muestra cuántas reservas nuevas hay

> **Status:** Propuesta (2026-12-06); sin implementar
> **Depends on:** SPEC 18 (notificaciones de reservas en tiempo real), SPEC 21 (negocios por dirección)
> **Date:** 2026-12-06
> **Objective:** Que el dueño y el personal de un negocio instalen el panel como una app en su celular (Android e iPhone), y que el ícono de la app y la campanita del panel muestren cuántas reservas nuevas hay sin ver.

---

## Por qué existe esta spec

El panel ya tiene una campanita que suma 1, 2, 3 con cada reserva nueva, pero solo mientras el panel está abierto en el navegador. Quien atiende un local quiere tocar un ícono en su celular, como cualquier otra app, y ver ahí cuántas reservas llegaron.

Esta spec cubre **la entrega 1**: que la app sea instalable y que el número se vea con el panel abierto o recién abierto. Los avisos con la app **cerrada** (notificaciones push) son otra spec: dependen de claves, de guardar dispositivos y de enviar desde el servidor, y se decide aparte.

## Scope

**Dentro:**

- **App instalable.** Un `manifest` (nombre, nombre corto, colores del negocio por defecto, `display: standalone`, `start_url` = la dirección del panel del negocio, íconos de 192 y 512 px, ícono enmascarable) y un service worker mínimo que cumple lo que Chrome exige para instalar y deja la app cargar sin conexión una pantalla de "Sin conexión". No guarda datos de reservas ni de clientes en caché.
- **Una app por negocio.** Cada negocio se instala con su propia dirección (`/n/<slug>/admin`); el `manifest` se calcula para el negocio que abre el panel, así un celular puede tener la app de dos negocios y no se mezclan.
- **Guía para instalar, dentro del panel y solo en celular:**
  - **Aviso al entrar:** una tarjeta "Instala BookingApp en tu celular" con un botón. Se puede cerrar y no vuelve a aparecer en ese celular.
  - **Entrada fija:** "Instalar app" en el menú del usuario (arriba a la derecha), disponible siempre en celular mientras la app no esté instalada.
  - **Android:** el botón dispara el aviso nativo de instalación (`beforeinstallprompt`).
  - **iPhone:** no existe aviso nativo, el botón abre una guía de 3 pasos con dibujos: *Compartir → "Añadir a pantalla de inicio" → "Añadir"*. Si el usuario no está en Safari, la guía dice que abra la dirección en Safari.
  - Cuando la app ya está instalada (`display-mode: standalone`), la tarjeta y la entrada desaparecen.
- **Número en el ícono de la app.** El contador de reservas sin ver que ya existe (campanita) se refleja en el ícono con `navigator.setAppBadge(n)` donde el sistema lo permite, y se borra al abrir el panel (`clearAppBadge`).
- **Nada que ver con el dueño del sistema:** el panel de plataforma (`/owner`) no es instalable ni tiene contador; su sistema de avisos es aparte y se hace luego.

**Fuera:**

- Notificaciones push con la app cerrada (otra spec: claves VAPID, guardar dispositivos por negocio y por persona, enviar al crear una reserva).
- Funcionar sin conexión con datos de reservas.
- Publicar la app en Play Store o App Store.
- Avisos para el dueño del sistema.

## Data model

Sin colecciones nuevas ni cambios en el backend.

- `localStorage`: `install-prompt:dismissed` (el aviso se cerró en este celular).
- Archivos nuevos en `public/`: `manifest.webmanifest` (o una ruta que lo calcule por negocio), `sw.js`, `icon-512.png`, `icon-maskable-512.png`, `offline.html`.

## Implementation plan

1. RED/GREEN: un hook `useInstallPrompt` con cuatro estados (`installed`, `can-install` en Android, `ios-guide`, `unavailable`), probado con `beforeinstallprompt` simulado, `matchMedia('(display-mode: standalone)')` y el `userAgent` de iPhone.
2. RED/GREEN: componente `InstallAppCard` (el aviso) y `InstallAppGuide` (los 3 pasos de iPhone), con sus textos en español neutro.
3. Entrada "Instalar app" en el menú del usuario del `Topbar`, solo en celular y mientras no esté instalada.
4. `manifest` por negocio: la ruta lo arma con el `slug` del negocio y los colores por defecto de la marca; `index.html` lo enlaza y fija `theme-color` y las metas de iOS (`apple-mobile-web-app-capable`, título).
5. Service worker mínimo registrado solo en producción y solo para el panel; pantalla de "Sin conexión".
6. Badge: un efecto en `useBookingNotifications` que llama a `setAppBadge(count)` cuando el sistema lo soporta y no falla si no.
7. Documentación en `docs/` y prueba en dispositivos reales (Android Chrome e iPhone Safari 16.4 o superior).

## Acceptance criteria

- [ ] En Android Chrome, el panel de un negocio cumple los requisitos de instalación (manifest válido, service worker, íconos) y el botón "Instalar" abre el aviso nativo.
- [ ] En iPhone, "Instalar app" abre la guía de 3 pasos; la app añadida a la pantalla de inicio abre el panel de ese negocio a pantalla completa.
- [ ] La tarjeta no aparece en computadora, ni cuando la app ya está instalada, ni después de cerrarla.
- [ ] Dos negocios se instalan como dos apps distintas, cada una con su `start_url`.
- [ ] El contador de la campanita aparece también en el ícono donde el sistema lo permite, y desaparece al abrir el panel.
- [ ] Un navegador sin la API de badge, o sin service worker, sigue funcionando sin errores.
- [ ] El service worker no guarda en caché respuestas de `/api/*`.
- [ ] El panel de plataforma `/owner` no ofrece instalación ni contador.
- [ ] vitest, build y e2e en verde.

## Decisions

- **Dos entregas, no una:** instalar y mostrar el número es seguro y barato. Los avisos push tocan datos de personas y dinero de envío, y merecen su propia spec.
- **Una app por negocio:** cada negocio es un producto distinto para quien lo atiende.
- **La guía vive en el panel, no en un correo ni en un manual:** aparece donde la persona ya está, y solo cuando le sirve.
- **No se guardan datos en caché:** una reserva o un cliente nunca queda en el celular después de cerrar sesión.

## Risks

- Item 6 (no hay prueba automática que detecte un fallo en un celular real): se compensa con una prueba manual en Android e iPhone antes de dar la spec por cerrada.
- iPhone: la instalación y el número en el ícono exigen iOS 16.4 o superior y la app añadida a la pantalla de inicio; en versiones anteriores solo funciona la campanita dentro del panel.
- Un service worker mal hecho puede dejar a un usuario con una versión vieja del panel: por eso no guarda nada salvo la pantalla de "Sin conexión" y se actualiza al abrir.

## What is **not** in this spec

Notificaciones push con la app cerrada, el sistema de avisos del dueño del sistema, funcionar sin conexión con datos, tiendas de aplicaciones.
