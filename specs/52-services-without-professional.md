# SPEC 52 — Servicios sin profesional: el cliente reserva directo el servicio

> **Status:** Implementado (2026-12-31); e2e completo en verde (114/114)
> **Depends on:** SPEC 08, SPEC 11, SPEC 13, SPEC 14
> **Date:** 2026-12-31
> **Objective:** Que un negocio pueda ofrecer servicios sin profesional asignado, que el cliente reserve eligiendo servicio, fecha y hora, y que la experiencia del profesional sea opcional y no se muestre vacía.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-31): "quiero ampliar este negocios para reservas a cualquier tipo de negocio, lo de la expereiencia quiero que sea opcional, lo de el nombre de profesional tambien quiero que sea opcional, si tengo un servicio donde solo quiero colocar el servicio mas la descripcion del mismo, el sistema lo permita."

El mismo pedido incluye editar los textos de la portada y el horario de día completo. Se separan en dos specs propias (ver Fuera).

Hoy cada servicio pertenece a uno o más profesionales. El cliente elige el profesional al reservar, la ocupación se calcula por profesional y la reserva guarda un `professional: { id, name }` obligatorio. La experiencia ya es opcional en el backend (queda `''`), pero el front la muestra igual.

Decisiones cerradas con el dueño (2026-12-31):

- **Agenda del local:** un servicio sin profesionales se reserva contra el local, de a **una cita a la vez** por local. La reserva guarda `professional: null`.
- **Por servicio:** un mismo negocio puede tener servicios con profesional y servicios sin profesional.
- **No se mezclan en una cita:** al elegir un servicio sin profesional, los que tienen profesional se deshabilitan con un aviso, y al revés.
- **Agendas separadas:** una cita sin profesional solo bloquea a otras citas sin profesional del mismo local. No bloquea a los profesionales.
- **Sin línea de profesional:** el resumen, los correos, los recordatorios y el panel omiten el profesional en una cita sin profesional.
- **Panel:** un servicio no tiene profesional cuando su lista de profesionales queda vacía.
- **Experiencia:** si está vacía no se muestra, y el formulario la marca como opcional.

## Scope

**Dentro:**

- **Servicio sin profesionales:** `professionals: []` pasa a ser válido al crear y al editar un servicio. Hoy el panel exige al menos uno.
  - En el formulario del servicio del panel, la ayuda bajo la lista dice "Sin profesionales: el cliente reserva directo el servicio".
- **Catálogo público:** un servicio activo sin profesionales se muestra como reservable. La tarjeta muestra nombre, descripción, precio y duración, sin profesionales.
- **Selección de servicios:**
  - Al elegir un servicio sin profesional, los servicios con profesional quedan deshabilitados con el aviso "Este servicio se reserva aparte: no se combina con servicios con profesional." Al revés pasa lo mismo, con el mismo aviso.
  - Varios servicios sin profesional sí se combinan en una cita, en bloque seguido, como hoy.
- **Disponibilidad:**
  - Si la selección es de servicios sin profesional, los horarios libres salen del horario del local (SPEC 12, con sus horas de inicio por día de la SPEC 06).
  - Se descuentan las citas no canceladas **sin profesional** del mismo local que se superponen.
  - Las citas con profesional no cuentan.
- **Reserva:**
  - `POST /api/bookings` acepta la selección sin profesional, sin `professionalId`, y guarda `professional: null`.
  - Si dos clientes piden el mismo horario sin profesional en el mismo local, el segundo recibe el conflicto que ya existe para un profesional ocupado.
- **Paso de profesional:** el modal de reserva salta el paso de elegir profesional: servicio → fecha y hora → datos → confirmación.
- **Sin línea de profesional:** confirmación, correos de reserva y de cancelación (SPEC 02), recordatorios (SPEC 24), mensajes del bot de WhatsApp (SPEC 26), lista y detalle de citas del panel, y edición de la cita en el panel.
  - En la lista del panel, el filtro por profesional agrega la opción "Sin profesional".
- **Experiencia opcional:**
  - `ProfessionalCard` y la vista pública no muestran la línea de experiencia cuando está vacía.
  - El formulario de profesionales del panel rotula el campo "Experiencia (opcional)".
  - Lo mismo aplica a la especialidad: si está vacía no se muestra.
- **Lo existente no cambia:** los servicios con profesionales y sus reservas se comportan igual que hoy.

**Fuera:**

- Editar los textos de la portada pública por el admin (spec propia, siguiente).
- Horario de día completo y elegir libremente las horas del día (spec propia, siguiente).
- Cupo de varias citas simultáneas por servicio o por local (canchas, salas): siempre es una cita a la vez por local.
- Mezclar en una misma cita servicios con y sin profesional.
- Que una cita sin profesional bloquee a los profesionales del local.
- Cambiar los límites de planes: los servicios sin profesional no cuentan como profesional.
- Migrar servicios o reservas existentes.

## Data model

Sin colecciones nuevas.

- `Service.professionals: string[]` acepta `[]` (antes debía tener al menos uno).
- `Booking.professional: { id: string; name: string } | null`. `null` significa una cita en la agenda del local. Las reservas existentes no cambian.
- `Booking.professionalKey?` (clave de unicidad de la SPEC 14): para una cita sin profesional usa una clave del local (`location:<locationId>`), así el índice existente que impide citas superpuestas sigue funcionando sin un índice nuevo. Si al implementarlo la clave actual no permite esto sin cambiar el índice, se detiene y se pregunta.
- Respuesta de disponibilidad (`/api/availability` y vista pública): agrega `mode: 'professional' | 'location'`. En `location`, `professionals` es `[]` y cada `times[i].professionals` es `[]`.
- Cuerpo de `POST /api/bookings`: `professionalId` pasa a ser opcional; es obligatorio solo si la selección es de servicios con profesional.

## Implementation plan

1. **Catálogo (RED/GREEN):** `professionals: []` válido en las reglas de servicio. Regla nueva de selección: los servicios con y sin profesional no se combinan, con un error de dominio que lleva el mensaje del aviso. El presenter público incluye los servicios sin profesionales.
2. **Disponibilidad (RED/GREEN):** en `day-availability.rules.ts`, el modo `location`: horas libres del local menos las citas sin profesional superpuestas. `public-view.rules.ts` y la respuesta agregan `mode`.
3. **Reservas (RED/GREEN):** `professional: null` en dominio, entidad y mapper. Crear y editar una cita sin profesional usa la clave del local. El conflicto de horario aplica igual. Contract tests del repositorio con una cita sin profesional en Mongo y en memoria.
4. **Mensajes:** plantillas de correo, recordatorios y bot de WhatsApp omiten la línea del profesional cuando es `null`.
5. **Front:**
   - `ServicesTab`: lista de profesionales vacía permitida, con la ayuda.
   - Selección de servicios: deshabilitar con el aviso.
   - `BookingModal`: saltar el paso de profesional en modo `location`.
   - `ConfirmationModal`, `BookingsTable` y el filtro con "Sin profesional".
   - `ProfessionalCard`: no mostrar experiencia ni especialidad vacías; "Experiencia (opcional)" en `ProfessionalsTab`.
6. **Docs y e2e:** reservar un servicio sin profesional de punta a punta. Un segundo cliente no puede tomar el mismo horario en el mismo local; sí puede tomarlo con un profesional.

## Acceptance criteria

- [ ] Crear un servicio con `professionals: []` responde 201, y el panel lo permite con la ayuda "Sin profesionales: el cliente reserva directo el servicio".
- [ ] El catálogo público muestra el servicio sin profesionales con nombre, descripción, precio y duración.
- [ ] La disponibilidad de un servicio sin profesional responde `mode: 'location'` con los horarios del local, y no descuenta las citas con profesional.
- [ ] `POST /api/bookings` sin `professionalId` para un servicio sin profesional responde 201 y la reserva guardada tiene `professional: null`.
- [ ] Un segundo `POST /api/bookings` sin profesional, en el mismo local y horario superpuesto, recibe el conflicto de horario ocupado. En otro local sí se acepta.
- [ ] `POST /api/bookings` que mezcla un servicio con profesional y otro sin profesional se rechaza con el aviso "Este servicio se reserva aparte: no se combina con servicios con profesional."
- [ ] `POST /api/bookings` de un servicio con profesional sin `professionalId` sigue rechazándose como hoy.
- [ ] El modal de reserva de un servicio sin profesional no muestra el paso de elegir profesional.
- [ ] La confirmación, el correo de reserva, el de cancelación, el recordatorio y el mensaje de WhatsApp de una cita sin profesional no tienen línea de profesional.
- [ ] El panel lista la cita sin profesional, y el filtro "Sin profesional" la muestra sola.
- [ ] Un profesional sin experiencia no muestra la línea de experiencia en la página pública, y el formulario dice "Experiencia (opcional)".
- [ ] Las reservas con profesional existentes se ven y se cancelan igual que antes.
- [ ] jest, `test:int`, vitest y e2e en verde; `architecture.spec.ts` en verde.

## Decisions

- **Agenda del local y no un profesional oculto:** un profesional invisible "el negocio" sería un dato falso que aparece en estadísticas, límites del plan y exportes. Se descarta.
- **Una cita a la vez por local:** cubre peluquería, consultorio o estudio de un solo puesto. El cupo de citas simultáneas (canchas, salas) queda para otra spec.
- **Por servicio y no como modo del negocio:** un negocio con profesionales puede sumar un servicio sin profesional sin reconfigurar nada.
- **No mezclar en una cita:** evita una regla de ocupación cruzada (profesional y local a la vez).
- **Agendas separadas:** lo eligió el dueño. Lo que se reserva sin profesional no frena a los profesionales.
- **Sin profesional = lista vacía:** sin casilla extra; lo que no tiene profesionales no los muestra.
- **Pedido separado en tres specs:** catálogo, textos de la portada y horarios son áreas distintas; juntas serían un PR imposible de revisar.

## Risks

- **Clave de unicidad de reservas:** si `professionalKey` está atada al índice de forma que la clave del local no encaja, hace falta tocar un índice de una colección con datos. Es el punto donde parar y preguntar.
- **Código que asume `booking.professional.name`:** estadísticas, exportes, bot y recordatorios pueden romper con `null`. El paso 4 los recorre y los cubre con tests.
- **Rendimiento de disponibilidad:** el modo `location` consulta las citas del local en vez de las de un profesional. Puede necesitar un índice por local y fecha si la consulta no lo tiene.
