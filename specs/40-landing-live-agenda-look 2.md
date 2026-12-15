# SPEC 40 — La portada tiene paleta propia y una agenda en vivo que llama la atención

> **Status:** implementado
> **Depends on:** SPEC 38
> **Date:** 2026-12-12
> **Objective:** Darle a la portada y a las páginas legales una paleta propia, separada de la marca de los negocios. El hero pasa a ser oscuro, con un tablero de reservas de ejemplo que se anima solo, la demo se inclina con el cursor y la reserva confirmada entra al tablero. Se suman cifras del producto que cuentan al aparecer.

---

## Por qué existe esta spec

Con la SPEC 38 la portada ya muestra el producto, pero el dueño la sigue viendo plana: los mismos colores de la app y casi nada que se mueva. Quiere tonos nuevos, un estilo moderno y movimiento que llame la atención y se sienta tecnológico.

Lo llamativo sale del tema del producto, el tiempo y los turnos, y no de decoración genérica. La pieza central es un **tablero tipo aeropuerto (split-flap)** donde "llegan" reservas.

Decisiones cerradas con el dueño (2026-12-12):
- Hero oscuro y el resto de la página en papel frío.
- El tablero lleva el rótulo "Ejemplo en vivo".
- Las cifras son datos verdaderos del producto, no métricas.
- El tablero va en una franja debajo del hero.
- La spec no depende de la 39.
- Las páginas legales usan la paleta nueva.
- La inclinación 3D solo funciona con mouse.
- La reserva confirmada en la demo entra primera al tablero, resaltada.

## Scope

**Dentro:**

- **Paleta propia de la portada**, aislada de la marca de los negocios (SPEC 03):

  | Nombre | Hex | Uso |
  |---|---|---|
  | Tinta | `#0E1A3A` | Fondo del header y del hero |
  | Azul marca | `#295294` | Bloques grandes: tarjeta del plan Pro y franja final (`--landing-feature`) |
  | Azul eléctrico | `#5B8CFF` | Brillos, foco, hover |
  | Rojo marca | `#F62039` | "Confirmado" y resaltados (nunca texto chico sobre tinta) |
  | Rojo botón | `#E11937` | Botones primarios: el rojo marca apenas más profundo, para que el texto blanco pase AA (4,78:1) |
  | Papel frío | `#EEF2FA` | Fondo del resto de la portada y de las legales |

  - Dos scopes en `src/index.css`. El primero, **`.landing`** (papel frío), envuelve toda la portada y las páginas legales. El segundo, **`.landing-ink`** (tinta), va en el header y el hero.
  - Cada scope **redeclara los tokens `--color-*`** que usan esas pantallas: fondos, texto, acento, bordes, primario y foco. No alcanza con cambiar `--brand-*`, porque los `--color-*` ya llegan resueltos desde `:root`.
  - La marca de un negocio (la que `applyBrandColors` aplica, o la que queda en caché) **no cambia la portada**. Y la paleta de la portada **no cambia** las páginas de los negocios, `/admin` ni `/owner`.
- **Tablero "Ejemplo en vivo"**, una franja de ancho completo debajo del hero, sobre tinta:
  - Columnas: hora, servicio, negocio y estado (`CONFIRMADA`). Las filas salen de `TRADES` (SPEC 38).
  - Se ven 5 filas. Cada 4 s entra una reserva nueva arriba y la última sale.
  - Cada carácter que cambia gira como una paleta de tablero. La animación de una fila termina en 1,2 s o menos.
  - Un rótulo visible "Ejemplo en vivo" deja claro que las reservas no son reales.
  - **Pausa** cuando el tablero no está en pantalla (`IntersectionObserver`) y cuando la pestaña está oculta (`visibilitychange`).
  - **Con movimiento reducido**: 5 filas fijas, sin giro y sin filas nuevas.
  - **Accesibilidad**: el tablero animado es `aria-hidden`. Lo acompaña un texto solo para lectores de pantalla: "Ejemplo de reservas que llegan a un negocio mientras atiende". No usa `aria-live`, porque una fila cada 4 s sería ruido.
- **De la demo al tablero:** al tocar "Confirmar reserva" en la demo, esa reserva (hora, servicio y negocio del rubro elegido) entra primera al tablero, con el giro y resaltada en rojo de marca. Queda fija arriba hasta "Probar otra vez" o hasta cambiar de rubro.
- **Tarjeta de la demo con inclinación 3D:**
  - Con mouse (`pointer: fine`), la tarjeta se inclina hacia el cursor, como máximo ±6°, con un brillo azul eléctrico que lo sigue. Al salir, vuelve a plano.
  - En pantallas táctiles y con movimiento reducido: plana, con el brillo fijo y sin seguimiento.
  - Solo se animan `transform` y `opacity`.
- **Cifras del producto**, una franja sobre papel frío entre el tablero y Planes: "21 días gratis", "4 rubros", "24 h reservando" y "0 mensajes a mano".
  - Al entrar en pantalla, las tres primeras cuentan desde 0 hasta su valor y "0" cuenta hacia atrás desde 30. Cada cuenta dura 1,2 s y corre una sola vez.
  - Con movimiento reducido se muestran los valores finales sin contar.
  - El texto final está en el DOM desde el principio, para que los lectores de pantalla lean el valor real.
- **Hooks de React reutilizables:** `usePrefersReducedMotion` (escucha el cambio del sistema en vivo) e `useInView` (`IntersectionObserver`, con opción de disparar una sola vez).

**Fuera de alcance:**

- Cambiar las fuentes (siguen Red Rose y Montserrat; el tablero usa Montserrat en mayúsculas con `tabular-nums`).
- Métricas reales del backend (negocios activos, reservas tomadas): sería otra spec.
- Inclinación con el giroscopio del celular.
- Partículas, fondos animados, gradientes decorativos por sección y animaciones de entrada en cada sección.
- Librerías de animación (Framer Motion, GSAP…): CSS 3D, keyframes y React alcanzan.
- Las secciones de la SPEC 39: si se hacen después, heredan la paleta porque usan los mismos tokens.
- Las páginas de los negocios, `/admin` y `/owner`.

## Data model

Sin datos persistidos ni llamadas nuevas al backend.

```js
// src/components/landing/landingContent.js (se agrega)
export const BOARD_INTERVAL_MS = 4000;
export const BOARD_ROWS = 5;

export const PRODUCT_FACTS = [
  { value: 21, label: 'días gratis' },
  { value: 4, label: 'rubros' },
  { value: 24, suffix: ' h', label: 'reservando' },
  { value: 0, from: 30, label: 'mensajes a mano' },
];

// Una fila del tablero (se arma desde TRADES y desde la demo)
// { id: string, time: '11:00', service: 'Corte clásico', business: 'Barbería Sur', pinned: boolean }
```

```js
// src/hooks/usePrefersReducedMotion.js
export default function usePrefersReducedMotion(): boolean

// src/hooks/useInView.js
export default function useInView(options?: { once?: boolean, rootMargin?: string }): [ref, inView: boolean]
```

`BookingDemo` recibe una prop nueva y opcional, `onConfirm({ time, service, business })`, y avisa con `onConfirm(null)` al reiniciar.

## Implementation plan

1. **Paleta con scope.** Agregar `.landing` y `.landing-ink` a `src/index.css` con los `--color-*` redeclarados. Aplicarlas en `SaasSite.jsx` y `LegalPage.jsx` (envoltorio con `.landing`) y en `LandingHeader.jsx` y el hero (con `.landing-ink`). Tests: los dos scopes declaran todos los tokens que usa la portada y una marca aplicada en `:root` no los pisa. Revisar contraste AA del texto sobre tinta y sobre papel.
2. **Hooks.** Crear `usePrefersReducedMotion.js` y `useInView.js` en `src/hooks/`, con tests (cambio del `matchMedia` en vivo; entrar y salir de pantalla; `once`).
3. **Tablero.** Crear `FlapBoard.jsx` (con `FlapText.jsx` para el giro por carácter) y la franja debajo del hero. Tests con timers falsos: entra una fila cada 4 s, nunca hay más de 5, se pausa fuera de pantalla y con la pestaña oculta, con movimiento reducido queda fijo, y muestra el rótulo y el texto para lectores de pantalla.
4. **De la demo al tablero.** Agregar `onConfirm` a `BookingDemo`. `SaasSite` guarda la reserva confirmada y la pasa al tablero como primera fila resaltada. Se quita con "Probar otra vez" o al cambiar de rubro. Tests de integración en `SaasSite.landing.test.jsx`.
5. **Inclinación 3D.** Crear `TiltCard.jsx` y envolver la demo. Tests: con `pointer: fine` se aplica la transformación según la posición; en táctil o con movimiento reducido, ninguna; al salir vuelve a plano.
6. **Cifras.** Crear `ProductFacts.jsx` con `PRODUCT_FACTS`, `useInView` y la cuenta animada. Tests: los valores finales están en el DOM desde el principio, la cuenta corre una sola vez y con movimiento reducido no cuenta.
7. **Cierre.** Correr `npm test` y `npm run build`. Revisar en 375 px y 1366 px, con movimiento reducido y con teclado. Medir el contraste de los pares texto/fondo de la paleta. Comprobar que una página `/n/<slug>` con marca propia sigue igual.

## Acceptance criteria

- [ ] El header y el hero de la portada tienen fondo `#0E1A3A`; el resto de la portada y `/terminos` y `/privacidad`, `#EEF2FA`.
- [ ] Con una marca de negocio aplicada en `:root` (`applyBrandColors`), los colores de la portada no cambian.
- [ ] Las páginas `/n/<slug>`, `/admin` y `/owner` se ven igual que antes de esta spec.
- [ ] Todo texto sobre tinta y sobre papel frío cumple contraste AA (4,5:1 para el texto normal, 3:1 para el grande).
- [ ] El rojo `#F62039` no se usa como color de texto chico sobre tinta.
- [ ] Los botones primarios son `#E11937` con texto blanco; la tarjeta Pro y la franja final son `#295294`.
- [ ] El tablero muestra 5 filas y el rótulo visible "Ejemplo en vivo".
- [ ] Con movimiento permitido, entra una fila nueva cada 4 s y nunca hay más de 5.
- [ ] El tablero se pausa fuera de pantalla y con la pestaña oculta.
- [ ] Con `prefers-reduced-motion: reduce`, el tablero queda fijo, la tarjeta no se inclina y las cifras no cuentan.
- [ ] El tablero animado es `aria-hidden` y tiene un texto para lectores de pantalla; no usa `aria-live`.
- [ ] Al confirmar en la demo, esa reserva aparece primera en el tablero, resaltada; "Probar otra vez" o cambiar de rubro la quita.
- [ ] Con mouse, la tarjeta de la demo se inclina como máximo ±6° hacia el cursor y vuelve a plano al salir; en táctil queda plana.
- [ ] Las cifras muestran "21 días gratis", "4 rubros", "24 h reservando" y "0 mensajes a mano"; la cuenta corre una sola vez al entrar en pantalla.
- [ ] Las animaciones nuevas solo animan `transform` y `opacity`.
- [ ] La portada no tiene scroll horizontal en 375 px.
- [ ] No se agregó ninguna dependencia nueva a `package.json`.
- [ ] Los tests de las SPECS 35 y 38 siguen pasando; `npm test` y `npm run build` pasan.

## Decisions

**Tomadas:**

- **Botones primarios en rojo marca** (`#E11937`), por pedido del dueño (2026-12-14): "coloca los buttons del color ese tipo rosado, de nuestra paleta de colores". El tono exacto `#F62039` queda en 4,05:1 con texto blanco y no pasa AA; la tarjeta Pro y la franja final siguen en azul marca.
- **Paleta derivada de la marca actual** (el azul del botón y el rojo del logo), llevada a un registro más profundo, para no romper la identidad de BookingApp.
- **Scope que redeclara `--color-*`.** Los tokens derivados se resuelven en `:root`; cambiar solo `--brand-*` en un descendiente no tendría efecto.
- **Hero oscuro y resto claro.** El contraste fuerte va arriba, donde se juega la atención; planes, FAQ y legales se leen mejor en claro.
- **Una sola pieza que se mueve sola (el tablero).** El resto del movimiento responde a la persona (inclinación, confirmar, cifras al aparecer).
- **Tablero rotulado "Ejemplo en vivo".** Datos de ejemplo presentados como reales serían engañosos.
- **Cifras del producto en vez de métricas.** Son verdaderas y no hacen falta endpoints.
- **Tablero `aria-hidden` con texto alternativo**, porque `aria-live` anunciaría una fila cada 4 s.
- **Sin librerías de animación.** Menos peso en el bundle público, que ya supera los 500 kB.

**Descartadas:**

- **Toda la portada oscura.** Más dramática, pero cuesta más leer planes, FAQ y legales.
- **Tablero detrás del titular.** Competiría con el mensaje principal.
- **Tablero en lugar de la demo.** Se perdería la reserva interactiva de la SPEC 38.
- **Giroscopio en celular.** iPhone pide permiso explícito: fricción y más código.
- **Métricas inventadas** ("+1.000 negocios"). Restan confianza si no son ciertas.
- **Fondo negro con acento neón.** Es el "tecnológico" genérico y no sale del producto.

## Risks

- **La marca en caché pisa la portada.** `brandCacheScript` aplica en `:root` la marca del último negocio visitado. Mitigación: el scope `.landing` redeclara todos los `--color-*` que usa la portada, con un test que lo comprueba.
- **Rendimiento en celulares de gama baja.** Mitigación: solo `transform` y `opacity`, pausa fuera de pantalla y con la pestaña oculta, sin seguimiento del cursor en táctil.
- **Mareo o distracción.** Mitigación: se respeta `prefers-reduced-motion` en todo y el tablero es la única animación que corre sola.
- **Contraste del rojo sobre tinta.** Mitigación: el rojo va solo en bordes, fondos de resaltado y texto grande.
- **Timers que quedan vivos al desmontar.** Mitigación: limpiar todos los intervalos y observers en el `cleanup` de cada efecto, con un test que desmonta y avanza los timers.
