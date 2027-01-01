# SPEC 54 — Horario de día completo y grilla de horas que atiende el local

> **Status:** Implementado (2026-12-31); e2e completo en verde (114/114)
> **Depends on:** SPEC 05, SPEC 06, SPEC 12, SPEC 13
> **Date:** 2026-12-31
> **Objective:** Que el admin marque en una grilla de 30 minutos las horas que atiende cada día, incluso no seguidas, y que una casilla "Todo el día" abra el día de 00:00 a 24:00.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-31): "tambien quiero que los horarios sean permitidos colocarlos para todo el dia el usuario pueda dejar y marcar todo el dia completo el marca, elije las horas del dia que quiera."

Es la tercera de las tres specs del pedido "reservas para cualquier tipo de negocio" (SPEC 52 y SPEC 53).

Hoy cada día del local es `{ closed }` o `{ open, close, starts? }`:

- `open` y `close` van en grilla de 30 minutos, de 00:00 a 23:30, y el cierre no puede ser 24:00.
- `starts` (SPEC 06) limita las horas de inicio del día.

No se puede abrir el día entero ni cortar el día en dos tramos (ej.: 9-12 y 15-19).

Decisiones cerradas con el dueño (2026-12-31):

- **"Todo el día" = 00:00 a 24:00.**
- **Grilla de casillas de cada media hora del día**, que reemplaza apertura y cierre en el panel. Las horas marcadas pueden no ser seguidas.

## Scope

**Dentro:**

- **Grilla en el panel:** en Horarios, cada día muestra sus 48 bloques de 30 minutos (00:00, 00:30, … 23:30) como casillas. El admin marca los bloques que atiende.
  - Un bloque `HH:mm` cubre de `HH:mm` a `HH:mm + 30`.
  - Arrastrar con el mouse o el dedo marca o desmarca varios seguidos.
- **"Todo el día":** casilla por día que marca los 48 bloques (00:00 a 24:00). Desmarcarla deja la grilla vacía.
- **Día cerrado:** un día sin bloques marcados se guarda cerrado, como hoy (`{ closed: true }`).
- **Botón "Copiar a todos los días":** copia la grilla de un día al resto.
- **Disponibilidad:**
  - Una cita puede empezar en un bloque marcado solo si toda su duración cae en bloques marcados y seguidos.
  - Una cita no salta un hueco desmarcado.
  - En un día "Todo el día", una cita que empieza a las 23:30 y dura más de 30 minutos no entra: no cruza al día siguiente.
- **Horas de inicio (SPEC 06):** siguen existiendo. Deben estar dentro de los bloques marcados; si no, 400 con el mensaje que ya existe para horas fuera del horario.
- **Compatibilidad:**
  - Un día guardado con `{ open, close }` sigue funcionando igual.
  - El panel lo muestra en la grilla como los bloques de `open` a `close`. Al guardar desde la grilla se escribe el formato nuevo.
- La página pública de horarios (SPEC 07) muestra los tramos seguidos de cada día ("09:00–12:00 · 15:00–19:00", o "Abierto las 24 horas").

**Fuera:**

- Bloques de menos de 30 minutos.
- Citas que cruzan la medianoche.
- Horarios distintos por fecha (feriados, excepciones): siguen siendo semanales.
- Horario por profesional (sigue siendo del local).
- Migrar los días guardados con `open` y `close`.

## Data model

Sin colecciones nuevas. `DaySchedule` (`src/shared/domain/schedule/schedule.ts`) suma una variante:

```ts
type DaySchedule =
  | { closed: true }
  | { closed: false; open: string; close: string; starts?: string[] } // existing
  | { closed: false; blocks: string[]; starts?: string[] };            // new
```

- `blocks`: lista ordenada, sin repetidos, de bloques `HH:mm` de la grilla de 30 minutos (00:00 a 23:30), con al menos 1 bloque.
- "Todo el día" = los 48 bloques. No hay un flag aparte.
- Regla de dominio común: `intervalsOf(day)` convierte cualquier variante en tramos `[inicio, fin)` en minutos (0 a 1440). La disponibilidad y la página pública usan solo los tramos.

## Implementation plan

1. **Dominio compartido (RED/GREEN):** `intervalsOf(day)` para las tres variantes. Validación de `blocks` (grilla, orden, repetidos, no vacío) y de `starts` dentro de los tramos. Tramos seguidos se unen (09:00 + 09:30 = 09:00–10:00).
2. **Disponibilidad (RED/GREEN):** `day-availability.rules.ts` usa los tramos. Una cita entra solo si cabe entera en un tramo. Los casos con profesional y sin profesional (SPEC 52) leen el mismo horario.
3. **Catálogo:** `schedule-input.rules.ts` acepta la variante `blocks`, y entidad y mapper la persisten. Contract test del repositorio de locales con un día de bloques.
4. **Front:**
   - `ScheduleTab`: grilla de 48 casillas por día, arrastre, "Todo el día" y "Copiar a todos los días".
   - Lee los días viejos `open/close` como bloques.
   - La página pública muestra tramos o "Abierto las 24 horas".
5. **Docs y e2e:**
   - Un día 9-12 y 15-19 ofrece 11:30 a un servicio de 30 minutos, y no se lo ofrece a uno de 60.
   - "Todo el día" ofrece 00:00 y 23:30 a un servicio de 30 minutos.

## Acceptance criteria

- [ ] Guardar un día con `blocks` de 09:00 a 11:30 y de 15:00 a 18:30 responde 200, y la disponibilidad de un servicio de 30 minutos ofrece 11:30 y 15:00 pero no 12:00 ni 14:30.
- [ ] Un servicio de 60 minutos ese día no ofrece 11:30 (cruzaría el hueco).
- [ ] Un día con los 48 bloques ofrece 00:00 y 23:30 a un servicio de 30 minutos, y no ofrece 23:30 a uno de 60.
- [ ] `blocks` con un bloque fuera de la grilla ("09:15"), repetido o vacío responde 400.
- [ ] Una hora de inicio (SPEC 06) fuera de los bloques marcados responde 400 con el mensaje que ya existe.
- [ ] Un local guardado con `{ open, close }` ofrece los mismos horarios que antes de esta spec.
- [ ] En el panel, "Todo el día" marca las 48 casillas, y un día sin casillas marcadas se guarda cerrado.
- [ ] La página pública muestra "09:00–12:00 · 15:00–19:00" para ese día y "Abierto las 24 horas" para un día completo.
- [ ] jest, `test:int`, vitest y e2e en verde; `architecture.spec.ts` en verde.

## Decisions

- **Bloques y no tramos:** la grilla de casillas es lo que eligió el dueño, y una lista de bloques la representa tal cual. Los tramos se calculan.
- **Sin flag "todo el día":** los 48 bloques ya lo dicen. Un flag aparte podría contradecir a los bloques.
- **Variante nueva y no migración:** los días `open/close` siguen válidos. Se pasan a bloques solo cuando el admin vuelve a guardar.
- **24:00 solo como fin de tramo calculado:** el formato de hora no cambia (`HH:mm` hasta 23:30), así no se rompen los validadores existentes.
- **Sin cruzar la medianoche:** cada día es independiente. Cruzar días complica la ocupación y los recordatorios.

## Risks

- **Código que lee `open` y `close` directo:** la disponibilidad, la vista pública, el bot de WhatsApp y los recordatorios pueden asumir esos campos. El paso 1 centraliza en `intervalsOf`, y hay que buscar todos los usos.
- **Interacción con el intervalo de inicio (SPEC 05):** las horas de inicio se generan desde el comienzo de cada tramo, no solo desde `open`. Hay que cubrirlo con tests.
- **Grilla en celular:** 48 casillas por día es mucho en pantalla chica. El arrastre y "Copiar a todos los días" lo alivian; revisarlo en e2e móvil.
