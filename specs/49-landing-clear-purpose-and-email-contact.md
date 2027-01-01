# SPEC 49 — La portada dice de entrada que es un sistema de reserva de citas, y el contacto es solo el correo

> **Status:** Implementado (2026-12-29); verificado en producción (2027-01-01)
> **Depends on:** SPEC 38, SPEC 40, SPEC 45
> **Date:** 2026-12-29
> **Objective:** Que quien entra a la portada entienda en la primera pantalla que BookingApp es un sistema de reserva de citas, con un ejemplo visible también en el celular, y que el único contacto público sea `jrvn.dev@gmail.com`.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-29): "En la landing inicial, abajo no quiero que salga mi numero de whatsapp. Solo deja mi correo. y al inicio me gustaria dar mas un ejemplo de que estas entrandop en un portal para reserva de citas... Que es un sistema de reserva de citas... entre yt tipo no capte a primeras de que va la pag."

Estado actual (capturas del 2026-12-29, 1440×900 y 390×844):

- El `h1` dice "Tus clientes reservan solos. Vos atendés." y no menciona citas ni turnos.
- La frase "Sistema de reservas y agenda de turnos online" está arriba del `h1`, en `text-sm`, y se pierde.
- En el celular la demo de reserva (`TradePicker` + `BookingDemo`) queda debajo de los dos botones, fuera de la primera pantalla.
- La demo no tiene ningún rótulo que diga que es un ejemplo de cómo reserva un cliente.
- El número `59898115693` aparece en el footer (`CONTACT.whatsapp` en `src/components/landing/landingContent.js`) y en el JSON-LD `Organization` (`contactPoint.telephone` en `src/seo/landing-ld.js`).

Decisiones cerradas con el dueño (2026-12-29):

- **Correo de contacto:** `jrvn.dev@gmail.com`.
- **WhatsApp:** sale de todo el sitio, también del JSON-LD, donde lo reemplaza el correo.
- **Mensaje:** un título que dice de qué se trata, más un rótulo sobre la demo.
- **Celular:** la demo va antes de los botones.
- **Palabras:** "citas" en el título y "turnos" en el subtítulo, que es como se busca en Uruguay.

## Scope

**Dentro:**

- **Contacto** (`src/components/landing/landingContent.js`): `CONTACT` pasa a `{ email: 'jrvn.dev@gmail.com', whatsapp: null }`.
  - `LandingFooter.jsx` ya oculta un campo `null`, así que el footer muestra solo el correo, como `mailto:`.
  - El footer de las páginas legales usa el mismo componente y queda igual.
- **JSON-LD** (`src/seo/landing-ld.js`): `contactPoint` pasa a `{ '@type': 'ContactPoint', email: 'jrvn.dev@gmail.com', contactType: 'sales', areaServed: 'UY' }`, sin `telephone`.
- **Hero** (`src/pages/SaasSite.jsx`):
  - La línea de arriba sigue siendo exactamente `Sistema de reservas y agenda de turnos online`, una decisión de SEO de la SPEC 45.
  - Nuevo `h1`: `Reservas de citas online para tu negocio`.
  - Nuevo párrafo: `Tus clientes eligen el servicio, el día y la hora desde tu página, y el turno queda en tu agenda. Probalo {TRIAL_DAYS} días gratis: no se cobra nada hasta el día {TRIAL_DAYS + 1} y cancelás cuando quieras.`
  - Rótulo sobre la demo, arriba del `TradePicker`: un título corto `Así reserva un cliente tuyo` y una línea `Probalo: elegí un rubro, un día y un horario.`. La demo queda como una región con nombre accesible (`aria-labelledby` apuntando al título).
- **Orden en el celular** (menos de `md`): línea de arriba, `h1`, párrafo, demo con su rótulo y después los dos botones. En escritorio (`md` y más) el layout de dos columnas no cambia: texto y botones a la izquierda, demo a la derecha.
- **Prerender:** la portada prerenderizada (SPEC 45) lleva el `h1` nuevo y el rótulo de la demo.
- **Tests:**
  - `SaasSite.landing.test.jsx`: el `h1`, el rótulo de la demo, el footer con solo el correo y sin ningún enlace `wa.me`.
  - `landingContent.test.js`: `CONTACT`.
  - `prerender.test.js`: el `h1` nuevo y `contactPoint` con email.
  - Un test del orden en el DOM: en el celular la demo va antes de los botones.

**Fuera de scope (para futuras specs):**

- El `<title>` y la `description` de `SITE_META['/']` (`src/seo/route-meta.js`): siguen iguales.
- La imagen para compartir (`public/og/landing-hero.png`), que muestra el `h1` viejo. Se rehace en otra spec si el dueño quiere.
- El video de marketing (`marketing/record.spec.js`).
- El contacto de la página de cada negocio (`src/components/home/ContactSection.jsx`): es el contacto del negocio, no el de BookingApp.
- Cambios en la demo misma (rubros, horarios, el tablero en vivo).
- Cambios de colores, tipografías o de las otras secciones de la portada.

## Data model

No introduce estructuras nuevas. Cambian dos valores:

```js
// src/components/landing/landingContent.js
export const CONTACT = {
  email: 'jrvn.dev@gmail.com',
  whatsapp: null,
};

// src/seo/landing-ld.js (Organization)
contactPoint: { '@type': 'ContactPoint', email: 'jrvn.dev@gmail.com', contactType: 'sales', areaServed: 'UY' },
```

## Implementation plan

1. **Contacto.**
   - Tests primero (RED): `landingContent.test.js` espera el `CONTACT` nuevo, y `SaasSite.landing.test.jsx` espera en el footer un enlace `mailto:jrvn.dev@gmail.com` y ningún enlace a `wa.me`.
   - Cambiar `CONTACT` y actualizar el comentario de `LandingFooter.jsx` que menciona WhatsApp (GREEN).
2. **JSON-LD.** Test primero en `prerender.test.js`: `contactPoint` con `email`, sin `telephone`. Después cambiar `landing-ld.js`.
3. **Textos del hero.** Tests primero en `SaasSite.landing.test.jsx` (el `h1` nuevo y el párrafo nuevo) y en `prerender.test.js` (el `h1` nuevo en el HTML de `/`). Después cambiar `SaasSite.jsx`.
4. **Rótulo de la demo.** Test: hay una región con nombre `Así reserva un cliente tuyo` que contiene el `TradePicker` y la `BookingDemo`. Después agregar el rótulo en `SaasSite.jsx`.
5. **Orden en el celular.**
   - Separar los botones del bloque de texto y ordenar con grid: en el celular la demo antes que los botones; en `md` y más, los botones en la columna izquierda debajo del texto, como hoy.
   - Test: en el DOM los botones van después de la región de la demo.
   - Verificación visual: capturas a 390×844 y 1440×900, comparadas con las del 2026-12-29.
6. **Prerender y build.** `npm run build` (con el prerender) en verde. El HTML de `/` contiene el `h1` y el rótulo nuevos, y no contiene `59898115693`.

## Acceptance criteria

- [x] El footer de la portada y de `/terminos` y `/privacidad` muestra `jrvn.dev@gmail.com` como enlace `mailto:` y ningún número de teléfono.
- [x] Ninguna página pública tiene un enlace a `wa.me`.
- [x] El HTML prerenderizado de `/` no contiene `59898115693`.
- [x] El JSON-LD `Organization` tiene `contactPoint.email` igual a `jrvn.dev@gmail.com` y no tiene `telephone`.
- [x] El `h1` de la portada es `Reservas de citas online para tu negocio`.
- [x] La línea `Sistema de reservas y agenda de turnos online` sigue arriba del `h1`.
- [x] La demo tiene arriba el título `Así reserva un cliente tuyo` y la línea `Probalo: elegí un rubro, un día y un horario.`.
- [x] A 390×844 se ve el comienzo de la demo, el selector de rubros, sin hacer scroll, y los botones están debajo de la demo.
- [x] A 1440×900 el layout de dos columnas es el mismo de antes.
- [x] El `<title>` y la `description` de `/` no cambian.
- [x] `npm test` y `npm run build` en verde.

## Decisions

- **Sí:** un `h1` que nombra la cosa: "Reservas de citas online para tu negocio". El visitante tiene que saber qué es antes de leer nada más.
- **No:** mantener "Tus clientes reservan solos. Vos atendés." como `h1`. Es una buena frase de marca, pero no dice qué se reserva. Su idea queda en el párrafo ("el turno queda en tu agenda").
- **Sí:** mantener la línea de SEO de la SPEC 45 sin cambios. Esta spec revisa solo la regla de la SPEC 45 que decía que el `h1` no cambia.
- **Sí:** "citas" en el título y "turnos" en el subtítulo y el párrafo. "Citas" es la palabra del dueño y "turnos" es como se busca en Uruguay.
- **Sí:** un rótulo sobre la demo. Sin rótulo, la tarjeta de "Barbería Sur" parece de un negocio real, no un ejemplo para probar.
- **Sí:** en el celular la demo va antes de los botones. Es el ejemplo que el dueño pidió, y hoy queda fuera de la primera pantalla.
- **Sí:** el correo reemplaza al teléfono en el JSON-LD. Si el número quedara ahí, Google lo seguiría mostrando.
- **No:** cambiar el `<title>` y la `description`. Ya dicen "Sistema de reservas y agenda de turnos online", y cambiarlos pide otra decisión de SEO.

## Risks

| Risk | Mitigation |
| --- | --- |
| Google sigue mostrando el número un tiempo | Desaparece cuando Google vuelve a rastrear la portada. Se puede pedir un rastreo en Search Console (SPEC 45). |
| La imagen para compartir muestra el título viejo | Está fuera de esta spec. La imagen sigue mostrando el producto real, solo con otro título. |
| El correo publicado recibe spam | Es la decisión del dueño. Sigue siendo un `mailto:` común. |

## What is **not** in this spec

- Cambiar el `<title>` o la `description`.
- Rehacer la imagen para compartir o el video de marketing.
- Tocar el contacto de la página de cada negocio.
- Cambiar la demo, los colores o las otras secciones.

Cada uno de estos, si llega, va en su propia spec.
