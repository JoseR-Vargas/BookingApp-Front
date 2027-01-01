# SPEC 56 — Servicios por horas con mínimo y máximo

> **Status:** Implementado (2027-01-01); Back 2953 unitarias y 383 de integración, 1779 del Front y 118 e2e, todas en verde
> **Depends on:** SPEC 07, SPEC 11, SPEC 13, SPEC 14, SPEC 52, SPEC 54
> **Date:** 2027-01-01
> **Objective:** Que el admin pueda ofrecer un servicio por horas, con precio por hora, mínimo y máximo, y que el cliente elija cuántas horas reserva.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-01), por el negocio `lavomatew` (una van de fiesta): "no quiero cambiar la logica de la app. solo que el admin decida como le toman sus servicios [...] necesito que el pueda ofrecer a que minimo le tomen 2 h.. y que el cliente pueda elegir o paquetes o las horas que desee [...] asi los admin puedan config esta opcion tambien en el tenant."

Hoy todo servicio tiene precio y duración fijos. Eso ya cubre los **paquetes**. Falta un servicio cuya duración la elija el cliente.

Decisiones cerradas con el dueño (2027-01-01):

- El mínimo se define en cada servicio, no en el negocio.
- Se cobra un precio por hora: total = precio por hora × horas elegidas.
- El cliente suma tiempo de a media hora.
- El máximo es obligatorio.
- El cliente elige las horas en el paso 2, junto a la fecha y la hora.
- Un servicio por horas se reserva solo: no se combina con otros servicios.
- Está disponible para todos los negocios, en todos los planes.
- El cruce de medianoche y el tiempo entre reservas van en otras specs.

## Scope

**Dentro:**

- **Panel, Configuración > Servicios:** el formulario suma "Cómo se cobra", con dos opciones:
  - "Precio fijo" (por defecto): los campos de hoy, sin cambios. Es la opción para los paquetes.
  - "Por horas": "Precio por hora", "Mínimo de horas" y "Máximo de horas". Las horas se eligen de a 0,5.
- **Tabla de servicios del panel:** un servicio por horas muestra el precio como "$X / hora" y la duración como "2 h a 8 h".
- **Paso 1 de la reserva:** la tarjeta de un servicio por horas muestra "$X por hora" y "Mínimo 2 h". Los paquetes se ven igual que hoy.
- **No se combina:** con un servicio por horas elegido, los demás quedan deshabilitados, y al revés. El texto es "Este servicio se reserva por horas: no se combina con otros servicios."
- **Paso 2 de la reserva:** un selector "Cantidad de horas" con botones − y +.
  - Empieza en el mínimo y avanza de a 30 minutos.
  - Los botones se deshabilitan en el mínimo y en el máximo.
  - Al cambiar, se actualizan el total, la duración y los horarios libres.
  - Si la hora elegida ya no está libre para la nueva duración, se borra.
- **Disponibilidad:** ofrece solo los inicios en los que entran todas las horas elegidas, con las reglas de la SPEC 54.
- **Backend como autoridad:** valida la duración contra el servicio y calcula el precio. El precio nunca viaja desde el cliente.
- **Página pública de horarios (SPEC 07):** un servicio por horas se muestra como "desde 2 h", y sus horarios se calculan con el mínimo. Al reservar desde ahí, el cliente elige las horas en el paso 2.
- Funciona con y sin profesional (SPEC 52).

**Fuera (para otras specs):**

- Reservas que cruzan la medianoche, por ejemplo de 22:00 a 02:00.
- Tiempo de traslado o limpieza entre reservas.
- Precio base más hora extra, o precios distintos según el día o la hora.
- Combinar horas con paquetes o adicionales.
- Cambiar el tope de 480 minutos de los servicios de precio fijo.
- Señas o pagos del cliente al reservar.
- Una pantalla para editar reservas en el panel.

## Data model

Sin colecciones nuevas. `Service` (`src/catalog/domain/service.ts`, Back) suma dos campos:

```ts
type ServicePricing = 'fixed' | 'hourly';

interface Service {
  // ...existing fields
  price: number;               // hourly: price of ONE hour
  duration: number;            // hourly: the minimum, in minutes
  pricing: ServicePricing;     // absent in the store = 'fixed'
  maxDuration: number | null;  // hourly: the maximum, in minutes; fixed: null
}
```

Reglas de un servicio `hourly`:

- `duration` y `maxDuration` son múltiplos de 30, entre 30 y 1440.
- `maxDuration` es mayor o igual que `duration`.
- Un servicio `fixed` conserva la regla de hoy (`duration` entre 5 y 480) y no acepta `maxDuration`.
- Pasar un servicio de `hourly` a `fixed` borra `maxDuration`.
- Una edición parcial se valida sobre el servicio resultante, no solo sobre los campos enviados.

El catálogo público y el del admin devuelven `pricing` y `maxDuration`. Los servicios publicados de la página de horarios también suman `pricing`.

**La reserva no cambia de forma.** Guarda en `services[0]` la duración elegida y el precio ya calculado:

```ts
// 2.5 hours of a service at 10000 per hour
{ id: 'van', name: 'Van por horas', price: 25000, duration: 150 }
```

El precio es `Math.round(price * duration / 60)`, con la misma fórmula en Back y Front.

Cambios en la API:

| Pedido | Campo nuevo | Servicio por horas, sin el campo |
|---|---|---|
| `GET /api/availability` | `duration` (minutos) | Usa el mínimo |
| `POST /api/bookings/availability` | `duration` (minutos) | `400` |
| `POST /api/bookings` | `services[].duration` (minutos) | `400` |
| `PATCH /api/bookings/:id` | `services[].duration` (minutos) | Sin `services`, conserva la duración guardada; con `services`, `400` |

Errores `400` nuevos:

- Sin duración: `debes elegir cuántas horas quieres reservar`.
- Fuera de rango o no múltiplo de 30: `<servicio> se reserva de <mínimo> a <máximo>, de a media hora`.
- Duración enviada para un servicio de precio fijo: `<servicio> tiene una duración fija`.
- Un servicio por horas junto a otro: `Este servicio se reserva por horas: no se combina con otros servicios.`

## Implementation plan

Primero el Back (pasos 1 a 4) y después el Front (pasos 5 a 8). Cada paso lleva sus pruebas, escritas antes que el código.

1. **Catálogo, dominio y guardado (Back):** `pricing` y `maxDuration` en `service.ts`, `service.rules.ts`, `service.entity.ts`, `service.mapper.ts` y los presentadores. Un servicio guardado sin `pricing` se lee como `fixed`.
2. **Selección (Back):** `service-selection.rules.ts` recibe la duración elegida, la valida, calcula precio y duración totales y rechaza la combinación. La fachada `catalog.service.ts` y los adaptadores de reservas y disponibilidad la pasan.
3. **Disponibilidad (Back):** `GET /api/availability` acepta `duration`, y la clave de la caché la incluye. La página pública usa el mínimo y devuelve `pricing`.
4. **Reservas (Back):** crear, comprobar y editar usan la duración elegida. `planUpdate` detecta un cambio de duración aunque el servicio sea el mismo.
5. **Panel (Front):** "Cómo se cobra" en `ServicesTab.jsx` y `service.schema.js`, y la tabla de servicios. `catalog.schema.js` acepta los campos nuevos como opcionales.
6. **Reglas y estado (Front):** `serviceSelection.js` calcula el total con las horas elegidas y no permite combinar. `bookingState.jsx` guarda la duración elegida y la reinicia al cambiar de servicio.
7. **Reserva (Front):** tarjeta y resumen del paso 1, selector de horas en `ScheduleStep.jsx`, y la duración en `useAvailableTimes.js` y `bookingService.js`. El resumen y la confirmación muestran horas y total.
8. **Página pública y e2e (Front):** "desde 2 h" en `Availability.jsx`. Un e2e en el que el admin crea el servicio y el cliente reserva 3 h, y otro que reserva un paquete del mismo negocio.

## Acceptance criteria

- [x] El admin crea un servicio "Por horas" con precio por hora 10000, mínimo 2 h y máximo 8 h, y al reabrirlo ve los mismos valores.
- [x] Guardar un servicio por horas sin máximo, con máximo menor que el mínimo, o con 45 minutos responde `400` y no guarda nada.
- [x] Un servicio guardado antes de esta spec conserva su precio, su duración y sus horarios, y el panel lo muestra como "Precio fijo".
- [x] En el paso 2, el selector empieza en 2 h, no baja de 2 h y no sube de 8 h.
- [x] Pasar de 2 h a 2 h 30 cambia el total de 20000 a 25000.
- [x] Reservar 3 h a las 15:00 guarda `duration: 180` y `price: 30000`, y ocupa los seis bloques de 15:00 a 17:30.
- [x] En un día abierto de 09:00 a 18:00, 3 h ofrece 15:00 y no ofrece 15:30.
- [x] Con una reserva a las 17:00, 2 h ofrece 15:00 y 3 h no.
- [x] Si la hora elegida deja de estar libre al sumar tiempo, se borra y no se puede avanzar sin elegir otra.
- [x] `POST /api/bookings` con 90 minutos, con 510 minutos, con 130 minutos o sin duración responde `400` y no guarda nada.
- [x] Un precio enviado por el cliente en `POST /api/bookings` no cambia el precio guardado.
- [x] `POST /api/bookings` con un servicio por horas y otro servicio responde `400`, y en la web las demás tarjetas quedan deshabilitadas.
- [x] Pedir la disponibilidad de 2 h y luego de 4 h, el mismo día, no devuelve la respuesta guardada en caché de la primera.
- [x] Cambiar por la API la fecha de una reserva de 3 h conserva las 3 h.
- [x] La página pública muestra "desde 2 h", y reservar desde ahí permite elegir 4 h.
- [x] Un servicio por horas sin profesional se reserva con la agenda del local.
- [x] El selector se usa con el teclado, y un lector de pantalla anuncia la cantidad de horas al cambiarla.
- [x] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Sí: un paquete es un servicio de precio fijo.** Ya existe y funciona. Un tipo "paquete" aparte duplicaría el catálogo.
- **Sí: configuración por servicio.** Un negocio puede tener paquetes y horas a la vez, con mínimos distintos.
- **No: mínimo único del negocio.** Obligaría a la misma regla en todos los servicios por horas.
- **Sí: precio por hora.** Es un solo número para configurar y entender.
- **No: precio base más hora extra.** Suma un campo y una regla que hoy nadie necesita.
- **Sí: reutilizar `price` y `duration`.** Evita migrar datos. Su significado en un servicio por horas queda escrito en el tipo.
- **Sí: máximo obligatorio.** Sin él, una sola reserva puede bloquear el día entero.
- **Sí: selector en el paso 2.** Es el único lugar por el que pasan tanto el flujo normal como el que llega desde la página pública.
- **Sí: `400` al reservar sin duración.** Usar el mínimo en silencio podría cobrar algo distinto de lo que el cliente vio.
- **Sí: la edición de una reserva usa el catálogo actual**, como hoy. Si el admin cambió el precio o los límites, se aplican al reprogramar.
- **Sí: el cruce de medianoche va aparte.** Cambia la agenda de todos los servicios, también de los paquetes.

## Risks

| Riesgo | Mitigación |
|---|---|
| Una fiesta nocturna no se puede reservar si termina después de las 24:00 | Limitación conocida de la SPEC 54. Es la primera spec a seguir si el negocio trabaja de noche. |
| Dos reservas pegadas no dejan tiempo para trasladar la van | El admin lo organiza a mano hasta que exista su spec. |
| La caché devuelve horarios de otra duración | La duración es parte de la clave, con una prueba propia. |
| Una app instalada con la versión anterior del Front no envía la duración | El Back responde `400` en lugar de reservar mal. Se publica primero el Back, y el admin crea servicios por horas cuando el Front nuevo ya está publicado. |
| El Front y el Back calculan totales distintos | Misma fórmula y los mismos casos de prueba, con medias horas y precios impares. |

## Lo que **no** está en esta spec

- Reservas que cruzan la medianoche.
- Tiempo entre reservas.
- Hora extra con otro precio, o tarifas por día u horario.
- Combinar horas con paquetes o adicionales.
- Señas o pagos del cliente.

Cada una, si llega, va en su propia spec.
