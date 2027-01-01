# SPEC 55 — Pruebas del Back en verde y pendientes de la revisión de las SPEC 52 a 54

> **Status:** Implementado (2027-01-01); Back 2917 unitarias y 370 de integración, 1763 del Front y 115 e2e, todas en verde
> **Depends on:** SPEC 52, SPEC 53, SPEC 54
> **Date:** 2027-01-01
> **Objective:** Que todas las pruebas del Back pasen, para que una falla vuelva a significar un error real, y cerrar los pendientes que dejó la revisión de las SPEC 52 a 54.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-01): "si estas spec solo falta mergearlas, entonces abre otra spec y arregla los conflictos y los mergeo asi evitamos conflictos y errores a futura".

`master` arrastra tres pruebas que fallan. Ninguna es un error de la app:

| Prueba | Causa |
|---|---|
| `catalog.http.spec.ts`, tres altas simultáneas con el mismo nombre | El servidor de la prueba no queda abierto: el primer pedido que termina lo cierra y corta a los otros (`ECONNRESET`) |
| `billing.http.int.spec.ts`, límite mensual de reservas | Cancela una reserva sin `BUSINESS_TIMEZONE`, y sin zona horaria la cancelación responde `503`, como está documentado |
| `signup.http.int.spec.ts`, cupo de la prueba | La misma causa |

Al repetir la suite completa apareció una cuarta falla, intermitente y en una prueba distinta cada vez. Supertest pide un puerto al sistema en cada pedido, y con muchas suites en paralelo macOS puede dar el mismo puerto a dos: un pedido termina respondido por la app de otra prueba (se vio un `401` del panel en una ruta pública). La SPEC 48 había atenuado el problema, sin eliminarlo.

Además, las pruebas de integración reservan para el 2027-03-24: desde ese día la cancelación respondería `409` y volverían a fallar solas.

## Scope

**Dentro (Back):**

- Las tres pruebas pasan, sin cambiar lo que comprueban.
- Cada proceso de pruebas usa su propio rango de puertos y un solo servidor por app (`test/jest.setup.ts`). Se quitan los arreglos puntuales que había para lo mismo.
- Las pruebas de integración fijan su propia zona horaria y reservan en una fecha que no vence.
- `POST /api/bookings` con el nombre de un profesional, sin su identificador, para un servicio sin profesional: `400` `el servicio se reserva sin profesional`. Antes se creaba la reserva y el nombre se perdía.
- Los textos de la portada rechazan también los separadores de línea y de párrafo de Unicode (U+2028 y U+2029), igual que un salto de línea.
- Pruebas que faltaban:
  - la disponibilidad de un servicio sin profesional descuenta las reservas de su local;
  - la página pública de un servicio sin profesional: horarios, horas pasadas de hoy y `mode`;
  - `POST /api/bookings` por HTTP sin profesional (ausente y `null`);
  - reactivar una reserva sin profesional cancelada, con la hora libre y con la hora ya tomada;
  - el uso de la plataforma no cuenta la agenda de un local como profesional;
  - todos los textos de la portada, tarjetas incluidas, por HTTP;
  - un día cerrado en el horario y un día de bloques en la página pública;
  - una reserva no cruza un hueco ni la medianoche, al crearla y al cambiarla de hora.

**Dentro (Front):**

- Un diálogo que se cierra mientras todavía se está abriendo desaparece siempre. Headless UI 2.2.10 (la última versión) puede perder el final de la animación si React tarda más de un cuadro en dibujar: el diálogo quedaba puesto y bloqueaba el panel. Se corrige en `ConfirmDialog` y en `Modal`, la ventana de reservas (`src/hooks/useDialogPresence.js`).

**Fuera:**

- Cambiar de horario una reserva cuyo servicio se quedó sin profesionales (hoy se cancela o se cambia de servicio).
- La dirección, el teléfono y el horario del bloque de contacto de la portada, que siguen siendo texto de ejemplo.
- Ejecutar las pruebas automáticamente en GitHub en cada PR.

## Implementation plan

1. Arreglar las tres pruebas y la fecha que vence.
2. Las dos reglas nuevas, cada una con su prueba.
3. Las pruebas que faltaban.
4. El diálogo que quedaba puesto (Front), con una prueba e2e que retrasa los dibujos de React.

## Acceptance criteria

- [x] `npx jest` y `npm run test:int` pasan completas, sin fallas.
- [x] La suite unitaria pasa 15 veces seguidas.
- [x] Ninguna prueba de integración reserva en una fecha de 2027.
- [x] Un profesional con nombre y sin identificador, en un servicio sin profesional, responde `400` y no guarda nada.
- [x] Un texto de la portada con U+2028 o U+2029 responde `400`.
- [x] Cada prueba de la lista de Scope existe y pasa.
- [x] Un diálogo cerrado durante su apertura desaparece, aunque React tarde en dibujar (e2e `delete-service`).
