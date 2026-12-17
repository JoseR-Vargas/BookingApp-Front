# SPEC 28 — Los cuatro primeros pasos: volver siempre al checklist

> **Status:** Implementado (2026-11-28)
> **Depends on:** SPEC 21
> **Date:** 2026-11-28
> **Objective:** Mientras el negocio recién creado no complete los cuatro pasos (Tu servicio, Tu equipo, Tus horarios, Tu página pública), cada vez que guarde uno de ellos el panel lo lleva arriba, al checklist, para que vea su progreso y continúe con el siguiente.

---

## Scope

**Dentro:**

- Los cuatro pasos, con estos nombres exactos: **1. Tu servicio**, **2. Tu equipo**, **3. Tus horarios**, **4. Tu página pública**.
- Tras guardar con éxito en cualquiera de las secciones de esos pasos (servicios, equipo, horarios, página pública), el panel hace scroll al checklist (inicio de la página) y lo muestra actualizado, con el siguiente paso pendiente resaltado.
- La redirección solo ocurre mientras haya pasos incompletos. Con los cuatro completos, el comportamiento es el de hoy (sin salto).
- Si el guardado falla, no hay salto: el error se ve donde está el formulario.
- El checklist y el salto aplican solo a negocios, nunca al dashboard del dueño.

**Fuera:**

- Cambiar qué cuenta como "paso completo" (se reutiliza la regla actual del checklist).
- Un tour guiado, vídeos o ayudas contextuales.
- Obligar a completar los pasos para recibir reservas.

## Data model

Sin datos nuevos. El estado de cada paso se calcula con lo que ya existe (servicios, profesionales, horarios, marca/página pública).

## Implementation plan

1. Test (RED): guardar un servicio con pasos incompletos dispara el scroll al checklist y refresca su estado; con los cuatro completos, no.
2. Un hook `useReturnToChecklist` que se llama tras un guardado correcto; compartido por las cuatro secciones (una sola regla, no cuatro copias).
3. Conectar el hook en servicios, equipo, horarios y página pública.
4. Hacer que el checklist se refresque tras cada guardado y resalte el siguiente paso pendiente.
5. e2e: negocio nuevo, guardar horarios → la vista queda en el checklist con el paso 3 marcado.

## Acceptance criteria

- [ ] Tras guardar los horarios de un negocio nuevo, la vista queda en el checklist y "Tus horarios" aparece completo.
- [ ] Lo mismo al guardar el primer servicio, el primer profesional y la página pública.
- [ ] Con los cuatro pasos completos, guardar en cualquiera de esas secciones no mueve la vista.
- [ ] Un guardado fallido no mueve la vista.
- [ ] El siguiente paso pendiente se ve resaltado en el checklist.
- [ ] Una sola implementación del salto, usada por las cuatro secciones (test que lo verifica por importación).
- [ ] vitest y e2e en verde.

## Decisions

- **Salto al checklist, no cambio de ruta:** la URL de la sección (`/admin/:section`) se conserva; solo se desplaza la vista. Evita romper el botón Atrás.
- **Solo mientras falten pasos:** después sería molesto para el uso diario.
- **Un hook compartido:** cuatro secciones, una regla.

## What is **not** in this spec

El dashboard del dueño (spec 27), los planes y el cobro (spec 29).
