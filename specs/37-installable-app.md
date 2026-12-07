# SPEC 37 — La app del negocio se instala en el celular y muestra las reservas nuevas

> **Status:** Aprobado. Construido (pasos 1 a 6); falta la prueba en celulares reales (paso 7)
> **Depends on:** SPEC 18, SPEC 21
> **Date:** 2026-12-07
> **Objective:** Que el dueño y el personal de un negocio instalen su panel como una app en Android y en iPhone, con el logo del negocio, y que el ícono y la campanita muestren cuántas reservas nuevas hay sin ver.

---

## Por qué existe esta spec

La campanita del panel ya suma 1, 2, 3 con cada reserva nueva, pero solo mientras el panel está abierto en el navegador. Quien atiende un local quiere tocar un ícono en su celular, como cualquier otra app, y ver ahí cuántas reservas llegaron.

Esta spec es **la entrega 1**: la app instalable y el número visible. Los avisos con la app **cerrada** (notificaciones push) dependen de claves, de guardar dispositivos por persona y de enviar desde el servidor: son otra spec, y el sistema de avisos del dueño del sistema es otra más.

Decisiones cerradas con el dueño (2026-12-07): el ícono es el logo del negocio; el manifest sale de una ruta del backend por negocio; la guía la ven el dueño y el personal; hay un Android y un iPhone reales para probar.

## Scope

**Dentro:**

- **Una app por negocio.** Cada negocio se instala con su propia dirección (`/n/<slug>/admin`). Un mismo celular puede tener la app de dos negocios sin que se mezclen.
- **Manifest dinámico en el backend.** `GET /api/manifest?tenant=<slug>` es público y responde un Web App Manifest con el nombre del negocio, `short_name`, `start_url` y `scope` = `/n/<slug>/admin`, `display: standalone`, `theme_color` y `background_color` de su marca, y los íconos. Un negocio que no existe o que no está abierto responde 404 como el resto de lo público.
- **Íconos.** El logo del negocio (`GET /api/branding/logo?tenant=<slug>`) declarado como ícono `any` y `maskable`; si el negocio no subió logo, los íconos de BookingApp de 192 y 512 px (archivos nuevos en `public/`). Nunca se usa el logo de otro negocio.
- **Service worker mínimo** (`public/sw.js`), registrado solo en producción y solo desde el panel: cumple lo que Chrome exige para instalar y muestra una pantalla `offline.html` cuando no hay conexión. **No guarda en caché ninguna respuesta de `/api/*`** ni datos de reservas o clientes.
- **Guía para instalar, dentro del panel y solo en celular:**
  - **Tarjeta al entrar:** "Instala BookingApp en tu celular" con un botón. Se puede cerrar y no vuelve a aparecer en ese celular.
  - **Entrada fija:** "Instalar app" en el menú del usuario (arriba a la derecha), en celular y mientras la app no esté instalada.
  - **Android:** el botón dispara el aviso nativo (`beforeinstallprompt`).
  - **iPhone:** no existe aviso nativo; el botón abre una guía de 3 pasos con dibujos: *Compartir → "Añadir a pantalla de inicio" → "Añadir"*. Si el navegador no es Safari, la guía lo dice.
  - Cuando la app ya está instalada (`display-mode: standalone`) la tarjeta y la entrada desaparecen.
  - La ven el dueño, el personal y la cuenta de solo lectura.
- **Número en el ícono.** El contador de reservas sin ver que ya existe (`useBookingNotifications`) se refleja con `navigator.setAppBadge(n)` donde el sistema lo permite, y se borra al abrir el panel (`clearAppBadge`).
- **El panel del dueño del sistema** (`/owner`) no es instalable ni tiene contador.

**Fuera de alcance (para otras specs):**

- Notificaciones push con la app cerrada (claves VAPID, dispositivos por negocio y por persona, envío al crear una reserva).
- El sistema de avisos del dueño del sistema.
- Datos de reservas sin conexión.
- Publicar la app en Play Store o App Store.

## Data model

Sin colecciones nuevas.

```js
// GET /api/manifest?tenant=sur  (público, sin sesión)
{
  name: 'Barbería Sur',
  short_name: 'Barbería Sur',            // 12 caracteres como máximo
  start_url: '/n/sur/admin',
  scope: '/n/sur/admin',
  display: 'standalone',
  theme_color: '#...',                   // color de la marca del negocio
  background_color: '#...',
  icons: [
    { src: '/api/branding/logo?tenant=sur', sizes: '512x512', purpose: 'any' },
    { src: '/api/branding/logo?tenant=sur', sizes: '512x512', purpose: 'maskable' },
  ],                                     // sin logo: /icon-192.png y /icon-512.png de BookingApp
}
```

- `localStorage`: `install-prompt:dismissed` (la tarjeta se cerró en este celular).
- Archivos nuevos del front en `public/`: `sw.js`, `offline.html`, `icon-512.png`, `icon-maskable-512.png`.
- Módulo nuevo del backend: `manifest` (caso de uso que arma el manifest a partir de la marca y el negocio, controlador público).

## Implementation plan

1. **Backend, RED/GREEN:** caso de uso `GetManifestUseCase` y `GET /api/manifest?tenant=` con tests: negocio abierto con y sin logo, negocio inexistente (404), negocio sin acceso (404), el `slug` en `start_url` y `scope`, `short_name` recortado, y que ningún dato de otro negocio aparece. Documentar en `docs/`.
2. **Front, RED/GREEN:** hook `useInstallPrompt` con cuatro estados (`installed`, `can-install`, `ios-guide`, `unavailable`), probado con `beforeinstallprompt` simulado, `matchMedia('(display-mode: standalone)')` y el `userAgent` de iPhone.
3. **Front:** componentes `InstallAppCard` y `InstallAppGuide` (los 3 pasos), con textos en español neutro; la entrada "Instalar app" en `UserMenu`, solo en celular y mientras no esté instalada.
4. **Front:** `<link rel="manifest">` apuntando a `/api/manifest?tenant=<slug>` al abrir el panel de un negocio; metas `theme-color` y de iOS (`apple-mobile-web-app-capable`, título) en `index.html`; íconos nuevos.
5. **Front:** service worker mínimo y su registro en producción, con `offline.html`.
6. **Front:** efecto en `useBookingNotifications` que llama a `setAppBadge(count)` y `clearAppBadge()`, sin fallar si el navegador no tiene esa API.
7. **Prueba manual en el Android y en el iPhone del dueño:** instalar, abrir, ver el número en el ícono, y comprobar que dos negocios quedan como dos apps.

## Acceptance criteria

- [ ] `GET /api/manifest?tenant=sur` responde un manifest con el nombre, el `start_url` y el `scope` de ese negocio, y 404 para un negocio que no existe o que no responde.
- [ ] El manifest de un negocio con logo lo usa como ícono; el de uno sin logo usa los íconos de BookingApp; ninguno usa el logo de otro negocio.
- [ ] En Android Chrome el panel cumple los requisitos de instalación y el botón "Instalar" abre el aviso nativo.
- [ ] En iPhone, "Instalar app" abre la guía de 3 pasos; la app añadida a la pantalla de inicio abre el panel de ese negocio a pantalla completa.
- [ ] La tarjeta no aparece en computadora, ni con la app ya instalada, ni después de cerrarla.
- [ ] Dos negocios se instalan como dos apps distintas, cada una con su `start_url`.
- [ ] El contador de la campanita aparece también en el ícono donde el sistema lo permite y se borra al abrir el panel.
- [ ] Un navegador sin la API de badge o sin service worker funciona sin errores.
- [ ] El service worker no guarda en caché respuestas de `/api/*`.
- [ ] `/owner` no ofrece instalación ni contador.
- [ ] jest, `test:int`, vitest y build en verde.

## Decisions

- **Sí:** el logo del negocio como ícono, porque quien tiene dos locales tiene que distinguirlos entre sus apps. **No:** el ícono de BookingApp para todos.
- **Sí:** manifest dinámico en el backend, porque el nombre, el ícono y la dirección de arranque son del negocio. **No:** un archivo fijo en el front, porque la app instalada abriría una dirección genérica. **No:** un manifest en un `blob:` generado en el navegador, porque Chrome no lo acepta para instalar.
- **Sí:** dos entregas separadas. Instalar y mostrar el número es contenido y seguro; los avisos push tocan datos de personas y merecen su propia spec.
- **Sí:** la guía vive en el panel y solo aparece cuando sirve (celular, sin instalar). **No:** un correo ni un manual aparte.
- **Sí:** la ven dueño, personal y solo lectura; instalar una app no da ningún permiso.
- **No:** guardar datos en caché, para que una reserva o un cliente nunca queden en el celular tras cerrar sesión.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Un logo pequeño o con proporciones raras se ve mal como ícono | El manifest lo declara a 512; se prueba con un logo real en los dos celulares y la guía de Marca recomienda un cuadrado de 512 px |
| Un service worker mal hecho deja una versión vieja del panel | Solo guarda la pantalla sin conexión, no el panel; se actualiza al abrir |
| iPhone con iOS anterior a 16.4 | Solo funciona la campanita dentro del panel; la guía lo avisa |
| La ruta pública del manifest permite averiguar qué negocios existen | Responde lo mismo que la portada pública de un negocio (nombre y logo) y 404 para el que no responde |
| No hay prueba automática de un celular real | Prueba manual obligatoria en el Android y el iPhone del dueño antes de cerrar la spec |

## What is **not** in this spec

- Notificaciones push con la app cerrada.
- El sistema de avisos del dueño del sistema.
- Funcionar sin conexión con datos de reservas.
- Publicar en Play Store o App Store.

Cada una, si se hace, va en su propia spec.

## Estado de la implementación (2026-12-07)

**Construido y probado con tests (pasos 1 a 6):**

- Backend: `GET /api/manifest?tenant=<slug>` (`src/branding/application/use-cases/get-manifest.use-case.ts`, `src/branding/infrastructure/http/manifest.controller.ts`), con su prueba de integración y `docs/installable-app.md`.
- Front: `src/pwa/` (`installPrompt.js`, `useAppManifest.js`, `useAppBadge.js`, `registerServiceWorker.js`), `src/components/pwa/` (`InstallAppCard`, `InstallAppGuide`), la entrada "Instalar app" en `UserMenu`, `public/sw.js`, `public/offline.html` y los íconos de 512 px.

**Pendiente: paso 7, la prueba en celulares reales** (la hace el dueño después del deploy; los tests automáticos no pueden verificarlo):

1. En el Android: abrir el panel de un negocio con logo en Chrome, tocar "Instalar" (tarjeta o menú), abrir la app y comprobar que arranca a pantalla completa en `/n/<slug>/admin`.
2. En el iPhone (iOS 16.4 o superior): abrir el panel en Safari, tocar "Instalar app", seguir los 3 pasos de la guía y abrir la app desde la pantalla de inicio.
3. Con un negocio con logo y otro sin logo: el ícono de la app es el del negocio en el primero y el de BookingApp en el segundo.
4. Instalar dos negocios en el mismo celular: quedan dos apps, cada una abre su propio panel.
5. Crear una reserva con el panel abierto: el número aparece en el ícono y se borra al leerlas.
6. Sin conexión: la app muestra "Sin conexión", no una página de error del navegador.
7. Cerrar sesión y comprobar que el celular no guarda ninguna reserva ni dato de cliente.

**Cuando el paso 7 esté hecho:** cambiar el estado de la cabecera a `Implementado`.

**Ideas anotadas para otras specs, sin hacer:** notificaciones push con la app cerrada (cada persona activa su botón, los avisos van solo al negocio de esa persona); el sistema de avisos del dueño del sistema; íconos de 512 px de BookingApp con la resolución original, si existe el logo grande.

