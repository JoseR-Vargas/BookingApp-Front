# SPEC 38 — La portada muestra el producto funcionando y responde las dudas antes de empezar

> **Status:** Implementado (2026-12-13)
> **Depends on:** SPEC 25, SPEC 35, SPEC 37
> **Date:** 2026-12-12
> **Objective:** Que quien entra a la portada pruebe una reserva de ejemplo de su propio rubro, lea un titular con más presencia y encuentre navegación, preguntas frecuentes, contacto y páginas legales.

---

## Por qué existe esta spec

La portada (`src/pages/SaasSite.jsx`) cuenta qué hace BookingApp pero casi no lo muestra. El ejemplo de reserva es decorativo, el header tiene un solo enlace y no hay FAQ ni footer. Se ve simple y no despeja las dudas que frenan el alta (la tarjeta, cancelar, los datos).

Esta spec es **la entrega 1 de 2** del rediseño de la portada. La entrega 2 (SPEC 39) trae las capturas reales, "Un día en tu agenda" y los planes con línea de tiempo.

Decisiones cerradas con el dueño (2026-12-12): dos specs; la demo muestra solo avisos por correo (WhatsApp se quitó en la SPEC 26); rubros Barbería, Estética, Consultorio y Tatuajes; footer con contacto y páginas legales nuevas; el texto legal es un borrador del agente pendiente de revisión legal; las cinco preguntas del FAQ de abajo.

## Scope

**Dentro:**

- **Demo de reserva interactiva** (reemplaza a `BookingSample`):
  - Se elige un día, se elige un horario libre y se toca "Confirmar reserva". Los horarios ocupados no se pueden elegir.
  - Al confirmar aparecen, en orden, dos avisos de ejemplo: el **correo de confirmación** ("Tu reserva está confirmada", con servicio, día y hora) y el **recordatorio por correo** ("Mañana a las 11:00 tenés tu turno"). No se menciona WhatsApp.
  - "Probar otra vez" vuelve al estado inicial.
  - Todo es local: no llama al backend y no crea reservas.
  - Se puede usar con teclado: los días y horarios son botones con estado `aria-pressed`, y los avisos se anuncian con `aria-live="polite"`.
  - Es el único momento animado de la página. Con `prefers-reduced-motion` los avisos aparecen sin animación.
- **Selector de rubro** encima de la demo: Barbería, Estética, Consultorio y Tatuajes. Cada rubro cambia el nombre del negocio, el servicio, la duración y los horarios de la demo, y reinicia la demo. Por defecto: Barbería.
- **Tipografía del hero:** un H1 bastante más grande (escala nueva en los tokens, no tamaños sueltos) y las horas de la demo con números tabulares (`font-variant-numeric: tabular-nums`).
- **Header fijo** con BrandMark y los enlaces "Cómo funciona" (ancla a la sección de la SPEC 39, o a la demo hasta que exista), "Planes" (ancla), "Preguntas" (ancla), "Ingresar" (`/login`) y el botón "Probar 21 días gratis" (`/empezar`). En celular los enlaces van a un menú desplegable.
- **FAQ** (sección "Preguntas frecuentes", acordeón con `<details>`), con estas cinco preguntas y respuestas basadas en lo que el producto ya hace:
  1. ¿Me cobran durante la prueba? (SPEC 35: se autoriza la tarjeta en Mercado Pago y no se cobra hasta el día 22).
  2. ¿Cómo cancelo? (desde el panel, antes del día 22, sin cobro).
  3. ¿Mis clientes necesitan crear cuenta? (no: reservan con su nombre y su correo).
  4. ¿Necesito instalar algo? (no: funciona en el navegador; el panel se puede instalar en el celular, SPEC 37).
  5. ¿Quién ve los datos de mis clientes? (solo tu negocio, SPEC 18).
- **Footer** con: BrandMark, contacto (enlace `wa.me` al +59898115693; sin correo, por decisión del dueño del 2026-12-12), enlaces a Términos y a Privacidad, y el año.
- **Páginas legales nuevas:** `/terminos` y `/privacidad`, con el layout de la portada (header y footer). Su texto es un **borrador** que muestra arriba un aviso visible "Borrador pendiente de revisión legal".

**Fuera de alcance:**

- Capturas reales, "Un día en tu agenda" y planes con línea de tiempo (SPEC 39).
- Testimonios: solo cuando haya clientes reales.
- Cambios de colores o de fuentes de la marca.
- Cambios en la página pública de cada negocio (`/n/<slug>`).
- Revisión legal del texto: la hace el dueño o un asesor.

## Data model

Sin datos persistidos ni llamadas nuevas al backend. Contenido estático en un módulo nuevo:

```js
// src/components/landing/landingContent.js
export const TRADES = [
  {
    id: 'barberia',
    label: 'Barbería',
    business: 'Barbería Sur',
    service: 'Corte clásico',
    minutes: 30,
    slots: ['09:00', '09:30', '10:30', '11:00', '12:30', '16:00'],
    taken: ['09:30', '12:30'],
  },
  // 'estetica', 'consultorio', 'tatuajes': mismos campos, valores propios
];

export const FAQ = [
  { question: '¿Me cobran durante la prueba?', answer: '...' },
  // las cinco del scope, en ese orden
];

export const CONTACT = {
  email: null,             // sin correo, por decisión del dueño (2026-12-12)
  whatsapp: '59898115693', // formato internacional, sin "+"
};
```

Estado de la demo (local al componente):

```js
{ trade: 'barberia', day: null, slot: null, step: 'choosing' | 'confirmed' }
```

## Implementation plan

1. **Contenido y tokens.** Crear `landingContent.js` con `TRADES`, `FAQ` y `CONTACT`. Agregar al `@theme` de `src/index.css` la escala del H1 del hero y la utilidad de números tabulares. La portada sigue igual.
2. **Demo interactiva.** Crear `src/components/landing/BookingDemo.jsx` (días, horarios, confirmar, avisos por correo, "Probar otra vez") con tests de comportamiento (elegir, ocupado no elegible, avisos, reinicio, sin WhatsApp). Reemplazar `BookingSample` en `SaasSite.jsx`.
3. **Selector de rubro.** Crear `TradePicker.jsx` y conectarlo a la demo. Tests: cambiar de rubro cambia negocio, servicio y horarios, y reinicia la demo.
4. **Hero tipográfico.** Aplicar la escala nueva al H1 y los números tabulares a las horas. Revisar en 375 px y 1366 px.
5. **Header fijo y FAQ.** Crear `LandingHeader.jsx` (con menú en celular) y `LandingFaq.jsx`. Agregar los `id` de ancla a Planes, FAQ y demo. Tests: los enlaces apuntan a sus destinos y el FAQ muestra las cinco preguntas.
6. **Footer y páginas legales.** Crear `LandingFooter.jsx`, `src/pages/Terms.jsx` y `src/pages/Privacy.jsx` con el aviso de borrador, y registrar `/terminos` y `/privacidad` en `App.jsx`. Mientras `CONTACT` tenga `null`, el footer no muestra ese dato (nunca un enlace roto). El enlace de WhatsApp muestra el número, no la palabra "WhatsApp".
7. **Cierre.** Pasar los tests existentes de `SaasSite.test.jsx` (precios, límites, enlaces por plan, `trial-terms`), correr `npm test` y `npm run build`, y revisar con teclado y con movimiento reducido.

## Acceptance criteria

- [ ] En la demo se puede elegir un día y un horario libre y confirmar; un horario ocupado no se puede elegir.
- [ ] Al confirmar se ven el correo de confirmación y el recordatorio por correo, con el servicio, el día y la hora elegidos.
- [ ] La palabra "WhatsApp" no aparece en la demo.
- [ ] La demo no hace ninguna llamada de red.
- [ ] "Probar otra vez" deja la demo como al entrar.
- [ ] Los cuatro rubros cambian negocio, servicio, duración y horarios, y reinician la demo.
- [ ] La demo se completa solo con teclado y los avisos se anuncian por `aria-live`.
- [ ] Con `prefers-reduced-motion: reduce` no hay animaciones en la demo.
- [ ] El header queda fijo al hacer scroll; en 375 px los enlaces están en un menú que abre y cierra.
- [ ] "Ingresar" lleva a `/login` y "Probar 21 días gratis" a `/empezar`.
- [ ] El FAQ muestra las cinco preguntas en el orden del scope y cada una abre su respuesta.
- [ ] `/terminos` y `/privacidad` cargan, muestran el aviso "Borrador pendiente de revisión legal" y están enlazadas desde el footer.
- [ ] El footer muestra el enlace `https://wa.me/59898115693` con el texto `+59898115693`, y ningún correo.
- [ ] Los tests existentes de `SaasSite.test.jsx` siguen pasando sin cambiar lo que comprueban.
- [ ] `npm test` y `npm run build` pasan.

## Decisions

**Tomadas:**

- **Dos specs en vez de una.** Siete ideas en una spec son difíciles de revisar y de entregar por partes.
- **Avisos solo por correo.** WhatsApp se quitó en la SPEC 26; mostrarlo prometería algo que no existe.
- **Demo 100 % local.** Una demo que crea reservas reales ensuciaría datos de un negocio y dependería del backend.
- **Un solo momento animado.** Animar cada sección es lo que hace que una página parezca de plantilla.
- **Borrador legal del agente**, marcado en pantalla como pendiente de revisión. No reemplaza asesoría legal.
- **`<details>` para el FAQ.** Accesible y sin JavaScript.

**Descartadas:**

- **Avisos por correo y "WhatsApp próximamente".** Una promesa sin fecha.
- **Testimonios de ejemplo.** Testimonios inventados restan confianza.
- **Una librería de animación.** Las keyframes del `@theme` alcanzan.

## Risks

- **Texto legal sin revisar en producción.** Mitigación: el aviso visible de borrador; el dueño decide cuándo publicarlo.
- **Contacto sin correo.** Decisión del dueño (2026-12-12): solo WhatsApp. Un campo en `null` no se muestra.
- **Header fijo tapando las anclas.** Mitigación: `scroll-margin-top` en las secciones de destino.
