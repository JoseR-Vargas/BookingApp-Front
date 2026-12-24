# SPEC 44 — La portada del producto deja de ofrecer "Ingresar"

> **Status:** Implementado (2026-12-24)
> **Depends on:** SPEC 34, SPEC 38
> **Date:** 2026-12-24
> **Objective:** Quitar el enlace "Ingresar" del encabezado de la portada y el enlace a `/login` del error de verificación de correo, porque los dos llevan al login del negocio por defecto y no al del negocio de quien entra.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-24): "quitar en el navbar el 'Ingresar' porque no sé a dónde redirige esto y si tenga sentido. ¿Quién va a ingresar allí y a dónde? Recuerda que esto es multi-tenant."

Lo que muestra el código:

- `LandingHeader.jsx:42` enlaza "Ingresar" a `/login`. Esa ruta no lleva negocio, así que abre el login del negocio por defecto (`principal`). El backend valida el login dentro del negocio (`tenantScope`), y por eso un administrador de otro negocio no puede entrar desde ahí aunque su correo y su contraseña sean correctos.
- Cada negocio entra por su propio enlace (`/n/<negocio>/login`), y el dueño del sistema entra por `/owner`. En la portada no hay nadie que deba usar `/login`.
- El mismo problema está en `VerifyEmail.jsx:46`. Cuando la verificación falla, el botón "Entrar a mi panel" apunta a `/login`. Ahí el backend no devuelve el slug, así que tampoco se puede llevar al login del negocio correcto. Cuando la verificación sale bien, el botón ya lleva a `/n/<negocio>/admin` y no cambia.

Decisiones cerradas con el dueño (2026-12-24): se quita el enlace sin reemplazo, la ruta `/login` se mantiene y el error de verificación ofrece "Volver al inicio".

## Scope

**Dentro:**

- **Encabezado de la portada (`src/components/landing/LandingHeader.jsx`).** Se quita el `<li>` con "Ingresar" en todas las vistas: el menú de escritorio y el menú desplegable del celular. Como las páginas legales (`LegalPage.jsx`) usan el mismo encabezado, allí también desaparece. Se mantienen igual las secciones (Cómo funciona, Planes, Preguntas), el botón "Probar N días gratis" y el botón del menú.
- **Error de verificación de correo (`src/pages/VerifyEmail.jsx`).** El botón del estado `error` cambia su texto de "Entrar a mi panel" a "Volver al inicio" y apunta a `/`. Los estados `checking` y `ok` no cambian.
- **Tests:**
  - `src/pages/SaasSite.landing.test.jsx`: la prueba que hoy espera "Ingresar" con `href="/login"` pasa a esperar que el encabezado no tenga ningún enlace "Ingresar". Se agrega una prueba que fija lo que no cambia: las tres secciones y "Probar N días gratis" siguen presentes.
  - `src/pages/VerifyEmail.test.jsx`: la prueba del error pasa a esperar "Volver al inicio" con `href="/"` y ningún enlace a `/login`. La prueba del caso correcto (`/n/<negocio>/admin`) sigue pasando sin cambios.

**Fuera de alcance:**

- La ruta `/login` sin negocio (`App.jsx:35`) y la redirección `/login.html` → `/login`. Siguen funcionando para el negocio `principal`; solo dejan de anunciarse en la portada.
- Una página que pregunte "¿cuál es tu negocio?" y redirija a su login.
- Recuperar el enlace del panel por correo cuando el administrador lo olvidó.
- Cambios en `/n/<negocio>/login`, en `/owner` o en el backend.
- Las otras specs del mismo pedido: SEO, alta con Google, encuesta después del servicio y reseñas con foto.

## Data model

Esta spec no agrega datos, endpoints ni helpers. Solo cambia dos enlaces de la interfaz.

## Implementation plan

1. **RED del encabezado:** cambiar la prueba de `SaasSite.landing.test.jsx` para que espere que el encabezado no tenga "Ingresar", y agregar la prueba de lo que no cambia. Correrla y ver que falla.
2. **GREEN del encabezado:** borrar el `<li>` de "Ingresar" en `LandingHeader.jsx`. La prueba pasa.
3. **RED del error de verificación:** cambiar la prueba del estado `error` en `VerifyEmail.test.jsx` para que espere "Volver al inicio" con `href="/"`. Correrla y ver que falla.
4. **GREEN del error de verificación:** cambiar el botón del estado `error` en `VerifyEmail.jsx`. La prueba pasa.
5. **Cierre:** buscar `"/login"` en `src/` (sin contar los tests) y confirmar que ningún componente de la portada ni de la verificación apunta a `/login` sin negocio. Correr la suite completa del front y el lint.

## Acceptance criteria

- [x] En `/`, el encabezado no tiene ningún enlace con el texto "Ingresar", ni en escritorio ni con el menú del celular abierto.
- [x] En `/terminos` y `/privacidad`, el encabezado tampoco muestra "Ingresar".
- [x] El encabezado sigue mostrando "Cómo funciona", "Planes", "Preguntas" y "Probar N días gratis".
- [x] En `/verificar` con un token inválido, el botón dice "Volver al inicio" y lleva a `/`.
- [x] En `/verificar` con un token válido, el botón sigue diciendo "Ir a mi panel" y lleva a `/n/<negocio>/admin`.
- [x] Abrir `/login` directamente sigue mostrando el login del negocio por defecto.
- [x] La suite de tests del front y el lint pasan. (Suite: 1612 tests en verde. El front no tiene lint configurado, así que no hubo lint que correr.)

## Decisiones tomadas y descartadas

- **Quitar el enlace sin reemplazo (tomada).** En la portada no hay nadie que deba usar `/login`: cada negocio entra por su enlace y el dueño del sistema por `/owner`. Un enlace genérico solo lleva a un login donde las credenciales fallan.
- **Reemplazarlo por una página "Mi negocio" que pida el slug (descartada por ahora).** Es más trabajo y nadie lo pidió. Si los administradores pierden su enlace, va en otra spec.
- **Mantener la ruta `/login` (tomada).** El negocio `principal` conserva su login corto y no se rompen enlaces viejos como `/login.html`.
- **Redirigir `/login` a la portada (descartada).** El negocio `principal` perdería su login.
- **"Volver al inicio" en el error de verificación (tomada).** Sin un token válido no se sabe de qué negocio es la persona; en la portada puede darse de alta otra vez, y el mensaje de error ya explica qué pasó.
- **Llevar el error de verificación al login del negocio (descartada).** Cuando el token falla, el backend no devuelve el slug.
- **Quitar el botón del error (descartada).** La persona quedaría sin una salida.

## Identified risks

- **Administradores que entraban desde la portada.** Si alguno usaba "Ingresar", ahora tiene que usar su enlace `/n/<negocio>/login` (está en Configuración > Compartir) o el que reciba por correo. Mitigación: el enlace no funcionaba para ningún negocio distinto de `principal`, así que en la práctica nadie entraba por ahí a otro negocio.
