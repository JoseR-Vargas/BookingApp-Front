# SPEC 57 — Reservas que terminan después de la medianoche

> **Status:** Implementado (2027-01-01); Back 2976 unitarias y 393 de integración, 1779 del Front y 119 e2e, todas en verde
> **Depends on:** SPEC 12, SPEC 13, SPEC 14, SPEC 52, SPEC 54, SPEC 56
> **Date:** 2027-01-01
> **Objective:** Que una reserva pueda terminar al día siguiente cuando el local también atiende esas horas, sin que nadie más pueda tomar la madrugada que ocupa.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-01), por el negocio `lavomatew`, que atiende las 24 horas: "me muestra solo hasta las 18 debiendo poder mostrar corrido hasta las 00".

Hoy una reserva tiene que terminar el mismo día. Un servicio de 340 minutos ocupa 12 bloques de media hora, así que su último inicio es a las 18:00 aunque el local siga abierto toda la noche.

Regla aprobada por el dueño (2027-01-01): una reserva puede pasar la medianoche **solo si el local también atiende esas horas del día siguiente**.

## Scope

**Dentro:**

- **Horarios ofrecidos:** un inicio vale si todos sus bloques están abiertos y libres, también los que caen en el día siguiente. Vale en la reserva, en la página pública y en la comprobación de un horario.
- **Reserva:** crear y editar aceptan esos inicios. La fecha de la reserva es la del inicio.
- **Ocupación:** la reserva bloquea la madrugada del día siguiente, y una reserva de esa madrugada bloquea los inicios de la noche anterior.
- **Dos reservas al mismo tiempo:** la base de datos rechaza la segunda, aunque una empiece un día y la otra el siguiente.
- **Aviso al cambiar el horario del local:** la parte de la reserva que cae en el día siguiente se compara con el horario de ese día.
- Servicios de precio fijo y por horas, con y sin profesional.

**Fuera:**

- Tiempo entre reservas.
- Cerrar una fecha puntual.
- Cambiar los topes de duración de los servicios.
- Cambios en las pantallas: muestran los horarios que responde el Back.

## Data model

`Booking.slots` conserva su forma. Los bloques del día siguiente siguen la cuenta desde la medianoche de la fecha de la reserva:

```ts
// 340 minutes from 23:00
{ date: '2027-01-08', time: '23:00', slots: ['23:00', '23:30', '24:00', '24:30', /* ... */ '28:30'] }
```

En MongoDB, la reserva suma `blocks`, calculado a partir de `date` y `slots`, con la fecha real de cada bloque:

```ts
blocks: ['2027-01-08T23:00', '2027-01-08T23:30', '2027-01-09T00:00', /* ... */]
```

- Índice único parcial nuevo: `{ tenantId, professional.id, blocks }`, solo en reservas confirmadas.
- `blocks` no sale en la API ni se acepta desde ella.
- **Sin migración.** Las reservas guardadas no tienen `blocks`. La comprobación previa las tiene en cuenta, y el índice actual por `date` y `slots` se conserva.

## Implementation plan

1. **Reglas puras (Back):** los bloques alcanzables desde un día incluyen los del siguiente. La ocupación de un día se lee desde la reserva del día anterior, la del mismo día y la del siguiente.
2. **Guardado (Back):** los lectores consultan los tres días en una sola consulta. Se suman `blocks` y su índice único.
3. **Casos de uso (Back):** disponibilidad, comprobación, creación y edición usan las reglas nuevas. También el aviso de cambio de horario.
4. **e2e y documentación:** un cliente reserva de noche y la madrugada siguiente queda ocupada.

## Acceptance criteria

- [x] Con el local abierto las 24 horas todos los días, un servicio de 340 minutos ofrece inicios hasta las 23:30.
- [x] Si el día siguiente está cerrado, o abre a las 09:00, el último inicio sigue siendo a las 18:00.
- [x] Si el local cierra antes de la medianoche, ofrece los mismos horarios que antes.
- [x] Si el día siguiente atiende solo hasta las 02:00, se ofrecen solo los inicios que terminan a las 02:00 o antes.
- [x] Reservar 340 minutos a las 23:00 ocupa hasta las 05:00 del día siguiente: ese día no ofrece 04:30 y sí ofrece 05:00.
- [x] Una reserva a la 01:00 impide reservar la noche anterior un servicio que llegue a esa hora.
- [x] De dos reservas simultáneas que se pisan en la madrugada, una que empieza cada día, se guarda una sola.
- [x] Una reserva guardada antes de esta spec también impide que otra la pise desde la noche anterior.
- [x] Editar una reserva que pasa la medianoche no choca consigo misma, y moverla libera la madrugada que ocupaba.
- [x] Cancelarla libera los dos días.
- [x] El 31 de diciembre y el sábado ocupan la madrugada del 1 de enero y del domingo.
- [x] Cambiar el horario del local avisa de una reserva cuya madrugada queda fuera del horario nuevo.
- [x] `blocks` no aparece en la API, y enviarlo en un `PATCH` no cambia nada.
- [x] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Sí: seguir la cuenta después de las 24:00 en `slots`.** La reserva conserva una sola fecha y una sola lista. No obliga a migrar.
- **No: dividirla en dos reservas.** Duplicaría al cliente, el precio, el aviso y la cancelación.
- **Sí: `blocks` con un índice único propio.** El índice actual incluye la fecha de la reserva, así que no ve un choque entre una que empieza hoy y otra que empieza mañana.
- **Sí: aplica a todos los negocios, sin opción en el panel.** El horario del local ya dice si atiende de madrugada.

## Risks

| Riesgo | Mitigación |
|---|---|
| Dos clientes toman la misma madrugada a la vez | Índice único por bloque real, con una prueba de reservas simultáneas |
| Volver a la versión anterior del Back con reservas nocturnas guardadas | La versión anterior no ve la madrugada ocupada. Antes de volver atrás hay que revisar esas reservas y borrar el índice nuevo (ver `docs/booking-slots.md`) |
| Negocios abiertos hasta las 24:00 que abren a las 00:00 empiezan a ofrecer más inicios | Es la regla aprobada. Los demás no cambian |
