# SPEC 39 — La portada muestra las pantallas reales, un día de agenda y la prueba como línea de tiempo

> **Status:** Implementado (2026-12-18)
> **Depends on:** SPEC 35, SPEC 38
> **Date:** 2026-12-12
> **Objective:** Que la portada muestre las pantallas reales del cliente y del dueño, cuente las funciones como un día de agenda y explique la prueba gratis y los planes con una línea de tiempo y una tabla comparativa.

---

## Por qué existe esta spec

Es **la entrega 2 de 2** del rediseño de la portada (la 1 es la SPEC 38). Hoy las funciones son una lista de checks, los planes son dos cajas con "Página pública: sí/no" y la explicación de la tarjeta es un párrafo. Las capturas reales ya existen en `marketing/screenshots/`, pero la portada no las usa.

Decisiones cerradas con el dueño (2026-12-12): se usan capturas reales en PNG convertidas a WebP (no mockups en JSX); "Un día en tu agenda" reemplaza a la lista de funciones; los planes llevan la línea de tiempo de la prueba y una tabla comparativa.

## Scope

**Dentro:**

- **Sección "Cómo funciona"** (`id="como-funciona"`, el destino del enlace del header de la SPEC 38), con un selector de dos vistas:
  - **"Tu cliente"**: el flujo de reserva en un marco de celular. Son tres capturas en secuencia: servicio, fecha y hora, y confirmación.
  - **"Vos"**: el panel en un marco de escritorio, con el dashboard y la lista de reservas.
  - El selector es un grupo de pestañas accesible (`role="tablist"`, flechas del teclado).
- **Capturas de celular nuevas.** Las de `marketing/screenshots/` son de escritorio (1366 × 820). Se agrega a `playwright.marketing.config.js` un proyecto de celular (390 × 844, `deviceScaleFactor: 2`) que captura los pasos de reserva 02, 03 y 05.
- **Imágenes optimizadas** en `public/landing/` como WebP en 1x y 2x (`srcset`), con `width`/`height` fijos, `loading="lazy"`, `decoding="async"` y `alt` descriptivo.
- **"Un día en tu agenda"** (reemplaza la sección "Qué incluye"). Es una línea de tiempo vertical con las cinco funciones actuales ancladas a horas, por ejemplo:
  - 23:40: un cliente reserva mientras dormís (página para compartir).
  - 23:40: le llega la confirmación por correo.
  - 08:00: sale el recordatorio de la cita.
  - 10:00: cada profesional atiende con su agenda y cada local con su horario.
  - Siempre: tus clientes y tus datos son solo de tu negocio.
  - El texto final lo fija la implementación, pero cada función de la lista actual `FEATURES` aparece una vez y no se promete nada que el producto no haga (sin WhatsApp).
- **Línea de tiempo de la prueba**, dentro de la sección Planes y conservando `data-testid="trial-terms"`: **Día 1** autorizás la tarjeta en Mercado Pago, sin cobro; **Día 21** último día para cancelar sin pagar; **Día 22** primer cobro del plan elegido.
- **Tabla comparativa de planes** (Pro y Negocio) en vez de las dos cajas: precio después de la prueba, profesionales, locales, reservas al mes, página pública y recordatorios. Los "sí/no" se muestran como ícono con texto accesible ("Incluido" / "No incluido"). Debajo de cada columna va su botón "Probar 21 días gratis", con el mismo enlace y `aria-label` de hoy. En celular la tabla pasa a una columna por plan.

**Fuera de alcance:**

- Todo lo de la SPEC 38 (demo, rubros, header, FAQ, footer, legales).
- Regenerar las capturas cuando cambie la UI: se rehacen a mano con `npm run shots`.
- Video en la portada.
- Cambios de precios o límites de los planes.

## Data model

Sin datos persistidos ni endpoints nuevos. Los precios siguen saliendo de `GET /api/plans` y los límites de `src/billing/plans.js`.

```js
// src/components/landing/landingContent.js (se agrega a lo de la SPEC 38)
export const SCREENS = {
  customer: [
    { src: '/landing/customer-service', alt: 'Elegir un servicio', width: 390, height: 844 },
    { src: '/landing/customer-time', alt: 'Elegir fecha, profesional y hora', width: 390, height: 844 },
    { src: '/landing/customer-done', alt: 'Reserva confirmada', width: 390, height: 844 },
  ],
  owner: [
    { src: '/landing/owner-dashboard', alt: 'Panel con las reservas del día', width: 1366, height: 820 },
    { src: '/landing/owner-bookings', alt: 'Lista de reservas', width: 1366, height: 820 },
  ],
}; // el componente arma `${src}.webp` y `${src}@2x.webp`

export const AGENDA_DAY = [
  { time: '23:40', title: 'Un cliente reserva mientras dormís', detail: '...' },
  // una entrada por cada función actual
];

export const TRIAL_STEPS = [
  { day: 1, title: 'Autorizás la tarjeta', detail: 'En Mercado Pago. No se cobra nada.' },
  { day: 21, title: 'Último día para cancelar', detail: 'Cancelás desde el panel y no pagás.' },
  { day: 22, title: 'Primer cobro', detail: 'El precio del plan que elegiste.' },
];
```

## Implementation plan

1. **Capturas.** Agregar el proyecto de celular a `playwright.marketing.config.js` y los pasos de captura móviles a `marketing/capture.spec.js`. Correr `npm run shots`, convertir las cinco capturas elegidas a WebP 1x y 2x y guardarlas en `public/landing/`. La portada sigue igual.
2. **Marcos de dispositivo.** Crear `DeviceFrame.jsx` (celular y escritorio, solo CSS y tokens) y `ScreenImage.jsx` (`srcset`, tamaños fijos, lazy). Tests de `alt`, `srcset` y `loading`.
3. **"Cómo funciona".** Crear `HowItWorks.jsx` con las pestañas "Tu cliente" y "Vos". Tests: cambiar de pestaña con clic y con flechas muestra las capturas de esa vista.
4. **"Un día en tu agenda".** Crear `AgendaDay.jsx` con `AGENDA_DAY` y reemplazar la sección "Qué incluye" de `SaasSite.jsx`. Test: aparecen todas las entradas y ninguna menciona WhatsApp.
5. **Línea de tiempo de la prueba.** Crear `TrialTimeline.jsx` con `TRIAL_STEPS`, con `data-testid="trial-terms"`. El test existente "says plainly that a card is asked for…" debe seguir pasando.
6. **Tabla comparativa.** Crear `PlansTable.jsx` y reemplazar las cajas de planes. Los tests existentes de precios, límites, enlaces por plan y "Precio a confirmar" deben seguir pasando sin cambiar lo que comprueban.
7. **Cierre.** Correr `npm test` y `npm run build` y revisar en 375 px y 1366 px, con teclado y con lector de pantalla en la tabla.

## Acceptance criteria

- [ ] "Cómo funciona" tiene `id="como-funciona"` y el enlace del header lleva ahí.
- [ ] La pestaña "Tu cliente" muestra tres capturas en marco de celular; "Vos" muestra dos en marco de escritorio.
- [ ] Las pestañas se cambian con clic y con las flechas del teclado.
- [ ] Toda captura de la portada es WebP con `srcset` 1x/2x, `width`, `height`, `loading="lazy"` y `alt` no vacío.
- [ ] `marketing/capture.spec.js` genera las capturas de celular a 390 × 844.
- [ ] "Un día en tu agenda" reemplaza a "Qué incluye" y contiene cada función de la lista actual una sola vez.
- [ ] La palabra "WhatsApp" no aparece en la portada.
- [ ] La línea de tiempo de la prueba muestra Día 1, Día 21 y Día 22 dentro de `data-testid="trial-terms"`.
- [ ] La tabla compara Pro y Negocio en precio, profesionales, locales, reservas al mes, página pública y recordatorios.
- [ ] Los "sí/no" de la tabla tienen texto accesible "Incluido" / "No incluido".
- [ ] En 375 px la tabla se lee sin scroll horizontal.
- [ ] Los botones "Probar Pro 21 días gratis" y "Probar Negocio 21 días gratis" llevan a `/empezar?plan=pro` y `/empezar?plan=negocio`.
- [ ] Todos los tests existentes de `SaasSite.test.jsx` pasan sin cambiar lo que comprueban.
- [ ] `npm test` y `npm run build` pasan.

## Decisions

**Tomadas:**

- **PNG reales convertidas a WebP.** Es rápido y muestra el producto real. A cambio, hay que rehacerlas cuando cambie la UI.
- **Capturas de celular nuevas.** Meter una captura de escritorio en un marco de celular mostraría una pantalla que el cliente nunca ve.
- **Pestañas en vez de las dos vistas apiladas.** Así cada vista tiene su espacio y la página no se alarga al doble.
- **Línea de tiempo en vez de párrafo.** Tres días concretos explican la tarjeta mejor que una frase.
- **Tabla en vez de cajas.** Comparar dos planes es leer filas, no buscar en dos tarjetas.

**Descartadas:**

- **Mockups en JSX.** Siempre fieles a la marca, pero mucho más trabajo; el dueño eligió capturas reales.
- **Carrusel automático de capturas.** Movimiento que nadie pidió, y cuesta usarlo con teclado.
- **Video en la portada.** Pesa más y no suma a esta entrega.

## Risks

- **Capturas desactualizadas.** Mitigación: `npm run shots` las regenera; agregar a la checklist de cambios visuales del panel.
- **Peso de las imágenes.** Mitigación: WebP, lazy, tamaños fijos (sin saltos de layout) y solo cinco capturas.
- **Datos reales en las capturas.** Mitigación: capturar solo contra datos de demo (`/n/principal` o seed local), nunca de un negocio real.
