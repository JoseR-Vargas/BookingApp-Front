# SPEC 50 — Los clientes de cada negocio instalan una app en el celular para reservar citas

> **Status:** Implementado (2026-12-30); falta que el dueño instale la app del cliente y la del panel en su celular
> **Depends on:** SPEC 19, SPEC 37
> **Date:** 2026-12-29
> **Objective:** Que el cliente de cualquier negocio instale en Android y en iPhone una app con el logo del negocio que abre su portada para reservar citas, separada de la app del panel del admin.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-29): "Quiero que cada cliente de cada tenant que se cree, se pueda descargar una pwa para agendar las citas y que el admin tambien pueda tener su acceso a la pwa. para ver su dashboard. para android e ios."

La SPEC 37 ya deja instalar el **panel** (`/n/<slug>/admin`) como app del admin, con manifest dinámico, guía para Android e iPhone y contador en el ícono. Falta la otra mitad: la app del **cliente**, que abre la portada pública del negocio y reserva igual que la web.

Decisiones cerradas con el dueño (2026-12-29):

- **Dos apps separadas:** la del panel (SPEC 37) sigue igual en su comportamiento; se agrega una app distinta para clientes.
- **La app del cliente arranca en la portada del negocio** `/n/<slug>`.
- **Invitación a instalar:** una tarjeta después de confirmar una reserva, más una entrada fija "Instalar app" en la página pública, solo en celular y mientras no esté instalada.
- **Funciones:** la app hace lo mismo que la web pública. Nada de "Mis citas", cuentas de cliente ni push.
- **Nombres:** la app del cliente se llama como el negocio; la del panel pasa a llevar "Panel" para que el dueño distinga las dos.

## Scope

**Dentro:**

- **Automático para todo negocio.** Cualquier negocio creado (SPEC 21) tiene su app de clientes sin configurar nada: el manifest se arma de su marca, igual que el del panel.
- **Manifest del cliente en el backend.** `GET /api/manifest?tenant=<slug>&app=client` es público y responde:
  - `id`, `start_url` y `scope` = `/n/<slug>`.
  - `name` = nombre del negocio; `short_name` = ese nombre recortado a 12 caracteres.
  - `display: standalone`, `theme_color` y `background_color` de la marca, los mismos íconos que la SPEC 37 (logo del negocio o los de BookingApp).
  - Un negocio que no existe o no está abierto responde 404, como el resto de lo público.
- **Manifest del panel, ajustado.** `GET /api/manifest?tenant=<slug>` (sin `app`, o con `app=panel`) responde lo mismo que hoy, con dos cambios:
  - `name` = `<nombre del negocio> Panel`; `short_name` = `Panel <nombre>` recortado a 12 caracteres.
  - Agrega `id` = `/n/<slug>/admin`, igual al `start_url` actual, para que la app ya instalada siga siendo la misma.
- **Un valor de `app` desconocido** responde 400.
- **Front, páginas públicas del negocio** (`/n/<slug>`, `/n/<slug>/disponibilidad`, `/n/<slug>/cancelar/:token`): apuntan `<link rel="manifest">` a `/api/manifest?tenant=<slug>&app=client` y registran el mismo service worker (`public/sw.js`) en producción.
- **El panel y el login** (`/n/<slug>/admin`, `/n/<slug>/login`, `/n/<slug>/asistente`) siguen apuntando al manifest del panel. Una página nunca lleva los dos manifests.
- **Invitación a instalar, solo en celular y mientras no esté instalada:**
  - **Tras reservar:** en el diálogo de reserva confirmada del `BookingModal`, una tarjeta "Instala la app de <negocio> para reservar más rápido" con un botón "Instalar app". Se puede cerrar y no vuelve a aparecer en ese celular.
  - **Entrada fija:** un botón "Instalar app" en la página pública del negocio (portada y disponibilidad).
  - **Android:** el botón dispara el aviso nativo (`beforeinstallprompt`).
  - **iPhone:** el botón abre la guía de 3 pasos que ya existe (`InstallAppGuide`), con "Safari" exigido si el navegador no lo es.
  - Con la app ya instalada (`display-mode: standalone`), la tarjeta y el botón desaparecen.
- **Diseño.** La tarjeta y el botón usan los colores de la marca del negocio, no los de BookingApp, porque el cliente instala la app del negocio. Textos en español neutro.
- **Sin caché de datos.** El service worker sigue sin guardar respuestas de `/api/*`, reservas ni datos de clientes.

**Fuera de alcance (para otras specs):**

- "Mis citas" en el celular, cuentas de cliente o inicio de sesión del cliente.
- Notificaciones push (al cliente o al admin) con la app cerrada.
- Contador en el ícono de la app del cliente.
- Reservar sin conexión.
- Publicar en Play Store o App Store.
- Un enlace desde la app del cliente hacia el panel del admin.
- Dominio propio por negocio.

## Data model

Sin colecciones nuevas.

```js
// GET /api/manifest?tenant=sur&app=client  (público, sin sesión)
{
  id: '/n/sur',
  name: 'Barbería Sur',
  short_name: 'Barbería Sur',            // 12 caracteres como máximo
  start_url: '/n/sur',
  scope: '/n/sur',
  display: 'standalone',
  theme_color: '#...',
  background_color: '#...',
  icons: [/* los mismos que la SPEC 37 */],
}

// GET /api/manifest?tenant=sur  (o &app=panel): lo de la SPEC 37 con estos cambios
{
  id: '/n/sur/admin',
  name: 'Barbería Sur Panel',
  short_name: 'Panel Barber',            // 'Panel ' + nombre, recortado a 12
  start_url: '/n/sur/admin',
  scope: '/n/sur/admin',
  // ...el resto igual
}
```

- Backend: `GetManifestUseCase` recibe el tipo de app (`'client' | 'panel'`) como entrada; el controlador traduce el query `app` y responde 400 a un valor desconocido. Sin cambios en `domain/` de `branding` más allá del tipo.
- `localStorage` del front: `install-prompt:client:dismissed` (la tarjeta del cliente se cerró en este celular). Es una clave distinta de `install-prompt:dismissed` (SPEC 37), para que cerrar una invitación no oculte la otra.
- Front: `useAppManifest` recibe el tipo de app (`'client' | 'panel'`, por defecto `'panel'`).

## Implementation plan

1. **Backend, RED/GREEN:** tests del caso de uso y de integración de `GET /api/manifest`:
   - `app=client`: `id`, `start_url` y `scope` = `/n/<slug>`, `name` del negocio, `short_name` recortado.
   - Sin `app` y con `app=panel`: `id` = `/n/<slug>/admin`, `name` con " Panel", `short_name` con "Panel ".
   - `app=otra`: 400. Negocio inexistente o no abierto: 404 en ambos tipos.
   - Ningún dato de otro negocio aparece.
   - Implementar y actualizar `docs/installable-app.md`.
2. **Front, RED/GREEN:** `useAppManifest('client' | 'panel')` arma el `href` correcto; las páginas públicas del negocio usan `'client'` y el panel sigue con `'panel'`. Test de que una página nunca deja dos `<link rel="manifest">`.
3. **Front, RED/GREEN:** `installPrompt` acepta una clave de "cerrada" por app; la del cliente es `install-prompt:client:dismissed` y la del panel no cambia.
4. **Front:** componente `ClientInstallCard` (tarjeta tras reservar) dentro del diálogo de confirmación del `BookingModal`, y botón "Instalar app" en la portada y en disponibilidad, ambos con colores de la marca y reutilizando `InstallAppGuide` para iPhone. Tests: no aparecen en computadora, con la app instalada, ni tras cerrar la tarjeta.
5. **Prueba manual en el Android y el iPhone del dueño** (después del deploy):
   - Instalar la app del cliente desde la portada y desde la tarjeta tras reservar; abre `/n/<slug>` a pantalla completa y permite reservar.
   - Instalar también la app del panel: quedan dos íconos, "Barbería Sur" y "Panel …", cada uno abre lo suyo.
   - Una app del panel instalada antes de esta spec sigue funcionando y muestra el nombre nuevo.
   - Dos negocios distintos quedan como dos apps de cliente distintas.

## Acceptance criteria

- [x] `GET /api/manifest?tenant=sur&app=client` responde `id`, `start_url` y `scope` = `/n/sur` con el nombre del negocio.
- [x] `GET /api/manifest?tenant=sur` responde `id` = `/n/sur/admin`, `name` = `<negocio> Panel` y `short_name` que empieza con `Panel `, de 12 caracteres como máximo.
- [x] `app` con un valor que no es `client` ni `panel` responde 400; un negocio inexistente o no abierto responde 404 en ambos tipos.
- [x] Un negocio recién creado tiene su app de clientes sin configurar nada.
- [x] Las páginas públicas del negocio apuntan al manifest del cliente; el panel, el login y el asistente apuntan al del panel; ninguna página lleva dos.
- [x] En Android Chrome, "Instalar app" en la página pública abre el aviso nativo; en iPhone abre la guía de 3 pasos.
- [x] La tarjeta aparece en el diálogo de reserva confirmada solo en celular y sin la app instalada, y no vuelve tras cerrarla.
- [x] Cerrar la tarjeta del cliente no oculta la del panel, ni al revés.
- [x] La tarjeta y el botón usan los colores de la marca del negocio.
- [x] El service worker sigue sin guardar en caché respuestas de `/api/*`.
- [ ] En el celular del dueño, la app del cliente y la del panel se instalan como dos apps distintas con nombres distintos.
- [x] jest, `test:int`, vitest y build en verde.

## Decisions

- **Sí:** dos apps separadas, porque el cliente no debe ver nada del panel y la app del panel de la SPEC 37 ya está probada. **No:** una sola app con un botón "Soy del negocio".
- **Sí:** un parámetro `app` en el manifest existente, con `panel` por defecto, para no romper el `href` que ya usa el panel. **No:** una ruta nueva para el manifest del cliente.
- **Sí:** `id` explícito en los dos manifests, con el del panel igual a su `start_url` actual, para que una app del panel ya instalada no se convierta en otra. Los `scope` se superponen (`/n/<slug>` contiene `/n/<slug>/admin`); el `id` distinto evita que el celular las confunda.
- **Sí:** "Panel" en el nombre de la app del admin, aunque cambia lo que dio la SPEC 37, porque el dueño tendrá dos íconos con el mismo logo. **No:** el mismo nombre en las dos.
- **Sí:** arrancar en la portada `/n/<slug>`, la misma entrada que el enlace que comparte el negocio. **No:** arrancar en disponibilidad.
- **Sí:** ofrecer la instalación justo después de reservar, que es cuando el cliente ya sabe que va a volver. **No:** una tarjeta al entrar, que interrumpe antes de reservar.
- **Sí:** la app hace lo mismo que la web. **No:** "Mis citas" en el celular, porque guardaría datos de reservas en el dispositivo, cosa que la SPEC 37 evitó a propósito.
- **Sí:** colores de la marca del negocio en la invitación del cliente. **No:** los de BookingApp, porque el cliente instala la app del negocio.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| Con las dos apps instaladas, un enlace a `/n/<slug>/admin` abre la app del cliente | El `scope` del panel es más específico y tiene su propio `id`; se prueba en los dos celulares con las dos apps instaladas |
| Cambiar el nombre del panel confunde a quien ya lo instaló | El ícono y el `id` no cambian; solo el texto bajo el ícono, que el sistema actualiza solo |
| `short_name` "Panel " + nombre recortado a 12 queda poco legible | Se prueba con nombres largos reales; si molesta, se ajusta el largo en otra spec |
| El service worker registrado en las páginas públicas deja una versión vieja | Sigue guardando solo `offline.html`; nada del sitio queda en caché |
| La ruta pública del manifest del cliente permite averiguar qué negocios existen | Responde lo mismo que la portada pública (nombre y logo) y 404 para el que no responde |
| iPhone con iOS anterior a 16.4 | La guía funciona igual; solo se agrega a la pantalla de inicio |

## Estado de la implementación (2026-12-30)

**Construido y probado con tests (pasos 1 a 4):**

- Backend: `GET /api/manifest?tenant=<slug>&app=<client|panel>` (`src/branding/domain/app-kind.ts`, `src/branding/application/use-cases/get-manifest.use-case.ts`, `src/branding/infrastructure/http/manifest.controller.ts`), con sus pruebas de caso de uso e integración y `docs/installable-app.md`.
- Front: `useAppManifest('client' | 'panel')` en las páginas públicas (`Home`, `Availability`, `CancelBooking`) y en las del dueño (`Admin`, `Login`, `Setup`); `CLIENT_DISMISSED_KEY` en `src/pwa/installPrompt.js`; `ClientInstallCard` en `ConfirmationModal` y `ClientInstallButton` en el `Navbar` de la portada y en el encabezado de disponibilidad (`src/components/pwa/`).
- `public/offline.html` ya no dice "tu panel": ahora también lo ve el cliente.

**Pendiente: paso 5, la prueba en celulares reales** (después del deploy).
