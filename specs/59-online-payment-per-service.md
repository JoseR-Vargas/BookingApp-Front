# SPEC 59 — Cobro online por servicio al reservar

> **Status:** Aprobado
> **Depends on:** SPEC 02, SPEC 11, SPEC 14, SPEC 23, SPEC 29, SPEC 52, SPEC 56, SPEC 57, SPEC 58, SPEC 60
> **Date:** 2027-01-01
> **Objective:** Que cada servicio pueda exigir una seña o el pago total por Mercado Pago para confirmar la reserva.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-01): "Quiero que cada tenant pueda integrar mercado pago por cada servicio que ofrezca."

La SPEC 58 conecta la cuenta del negocio. Esta cobra con ella.

Hoy una reserva nace confirmada. Con un pago de por medio, el horario se debe guardar mientras el cliente paga y liberarse si no lo hace.

Decisiones cerradas con el dueño (2027-01-01):

- Cada servicio elige entre no cobrar online, cobrar una seña en porcentaje o cobrar el total.
- En una reserva con varios servicios, se paga la suma de lo que pide cada uno.
- El horario se guarda durante 15 minutos.
- Solo se aceptan medios de aprobación inmediata, sin efectivo en redes de cobranza.
- Si la cuenta no está disponible, los servicios que cobran online no se pueden reservar.
- Si el cliente cancela una reserva pagada, el negocio decide y devuelve el dinero desde Mercado Pago.
- Está disponible en los planes Pro y Negocio, sin comisión de BookingApp.
- Cada negocio cobra en la moneda de su país: `UYU` en Uruguay y `ARS` en Argentina.

## Scope

**Dentro:**

- **Panel, Configuración > Servicios:** el formulario suma "Pago online", con tres opciones:
  - "No cobrar online" (por defecto).
  - "Cobrar una seña", con un porcentaje entero de 1 a 99.
  - "Cobrar el total".
- **Reserva del cliente:**
  - La tarjeta del servicio muestra "Seña del 50% online" o "Pago online".
  - El resumen muestra "Pagás ahora" y "Pagás en el local".
  - El botón final dice "Ir a pagar" y lleva a Mercado Pago.
- **Página de resultado del pago**, con cuatro estados: confirmando, confirmada, vencida y devuelta. Mientras el horario siga guardado, permite volver a intentar el pago.
- **Horario guardado 15 minutos**, sin depender de una tarea programada.
- **Confirmación solo con el pago verificado** en la API de Mercado Pago.
- **Devolución automática** de un pago aprobado que no puede confirmar la reserva:
  - el horario ya lo tomó otra persona;
  - la reserva fue cancelada antes de pagar;
  - el horario de la reserva ya pasó;
  - la reserva ya estaba pagada con otro pago.
- **Panel, Reservas:** estado "Esperando pago", monto pagado online, saldo y número de pago. Una reserva cancelada que estaba pagada muestra "Pagada online: la devolución la hacés desde Mercado Pago".
- **Página de cancelación:** si la reserva está pagada, avisa que el negocio resuelve la devolución.
- **Revisión diaria** de los pagos cuyo aviso no llegó.

**Fuera (para otras specs):**

- Devolver dinero desde el panel, o según un plazo de cancelación.
- Pagar el saldo online.
- Cobrar a una reserva ya creada, o enviar un enlace de pago.
- Seña de monto fijo.
- Efectivo en redes de cobranza.
- Comisión de la plataforma.
- Facturación electrónica, otras monedas y conversión entre monedas.
- Reportes de ingresos online.

## Data model

`Service` suma dos campos:

```ts
type OnlinePaymentMode = 'none' | 'deposit' | 'full';

interface Service {
  // ...existing fields
  onlinePayment: OnlinePaymentMode;  // absent in the store = 'none'
  depositPercent: number | null;     // integer from 1 to 99, only for 'deposit'
}
```

`Booking` suma dos estados y el pago:

```ts
type BookingStatus = 'pending_payment' | 'confirmed' | 'cancelled' | 'expired';

interface BookingPayment {
  amount: number;                    // what the client pays online, in `currency`
  currency: 'UYU' | 'ARS';           // the currency of the business when it was booked
  sellerUserId: string;              // the account that collects
  preferenceId: string | null;
  checkoutUrl: string | null;
  holdExpiresAt: Date;
  externalPaymentId: string | null;  // the approved payment
  paidAt: Date | null;
  refunds: { externalPaymentId: string; status: 'pending' | 'done'; at: Date }[];
}

interface Booking {
  // ...existing fields
  payment?: BookingPayment;          // absent = nothing to pay online
}
```

El documento guarda además `payment.tokenHash`, el SHA-256 del secreto de la página de resultado. Nunca sale de la capa de persistencia.

**Importe:** por cada servicio, con el precio ya calculado de la SPEC 56:

- `none`: 0.
- `deposit`: `Math.max(1, Math.round(price * depositPercent / 100))`.
- `full`: `price`.

El total online es la suma. Back y Front usan la misma fórmula y los mismos casos de prueba.

**Índice nuevo**, que se suma a los dos actuales:

```ts
{ tenantId: 1, 'professional.id': 1, blocks: 1 }
// name: 'uniq_active_professional_block', unique
// partialFilterExpression:
//   { status: { $in: ['pending_payment', 'confirmed'] }, blocks: { $exists: true } }
```

Impide que una reserva guardada y una confirmada tomen el mismo bloque. `$in` en un índice parcial exige MongoDB 6.0 o superior.

**Cambios de estado:**

| Desde | Hacia | Cuándo |
|---|---|---|
| `pending_payment` | `confirmed` | Pago aprobado |
| `pending_payment` | `expired` | Pasaron los 15 minutos, o falló la creación del cobro |
| `pending_payment` | `cancelled` | El admin la cancela |
| `expired` | `confirmed` | Pago aprobado tarde, con el horario todavía libre y en el futuro |

Cada cambio es una escritura atómica condicionada al estado anterior.

**Sin migración:** los servicios y las reservas guardadas conservan su comportamiento.

Cambios en la API:

| Ruta | Cambio |
|---|---|
| Catálogo público | Cada servicio suma `onlinePayment`, `depositPercent` y `paymentAvailable` |
| `POST /api/bookings` | Recibe `onlineAmount`, el importe que vio el cliente. Si hay que pagar, responde `pending_payment`, `checkoutUrl` y `paymentToken`, sin `cancelToken` |
| `GET /api/booking-payments/:token` | Pública, con límite de pedidos. Devuelve el estado, el importe, el resumen de la reserva y `checkoutUrl` si el horario sigue guardado |
| `POST /api/webhooks/booking-payments/:slug` | Avisos de Mercado Pago, firmados |
| `GET /api/booking-payments/reconcile` | Revisión diaria, con `CronSecretGuard` |

Errores nuevos al reservar:

- `400` si falta `onlineAmount` y hay algo para pagar.
- `409` si `onlineAmount` no coincide: `El importe a pagar cambió. Revisa tu reserva.`
- `409` si no se puede cobrar: `El pago online no está disponible en este momento.`
- `502` si Mercado Pago no crea el cobro. El horario se libera en el momento.

**Cobro en Mercado Pago:** `POST /checkout/preferences` con el token del negocio y estos datos:

- `external_reference`: el id de la reserva.
- `currency_id`: la moneda del negocio.
- `binary_mode: true`, y los medios `ticket` excluidos.
- `expires: true` y `expiration_date_to` igual a `holdExpiresAt`.
- `notification_url` con el slug del negocio.
- `back_urls` a `/n/<slug>/pago/<token>`.

Variables nuevas: `MP_CONNECT_UY_WEBHOOK_SECRET` y `MP_CONNECT_AR_WEBHOOK_SECRET`, las claves de avisos de las aplicaciones de la SPEC 58. Cada una pasa a ser obligatoria junto con las credenciales de su país. El aviso se verifica con la clave del país del negocio que indica la URL.

## Implementation plan

Cada paso lleva sus pruebas, escritas antes que el código. Hasta el paso 7 ningún servicio puede activar el cobro, así que el producto funciona como hoy.

1. **Validación en sandbox, sin código de producto:** con una cuenta conectada de cada país, confirmar la firma del aviso con `notification_url`, el vencimiento del cobro, los medios excluidos y una devolución. Anotar el resultado en esta spec.
2. **Estados y ocupación (Back):** estados nuevos e índice nuevo. Revisar cada consulta que usa `status` o cuenta reservas:
   - Ocupan horario `confirmed` y las `pending_payment` sin vencer.
   - `expired` no aparece en el panel ni cuenta en estadísticas o en el límite mensual del plan.
   - `pending_payment` no suma a los ingresos ni recibe recordatorios.
3. **Importe (Back):** regla pura en `src/shared/domain/`, junto a `service-pricing`.
4. **Cobros (Back):** módulo `src/booking-payments/` con el puerto `SellerPayments` (crear cobro, leer pago, buscar por reserva y devolver). Adaptadores de Mercado Pago y falso, con pruebas de contrato.
5. **Reservar con pago (Back):** `CreateBookingUseCase` guarda el horario y después crea el cobro. Antes de guardar, vence las reservas pendientes que ya pasaron su plazo.
6. **Confirmar o devolver (Back):** un único caso de uso, `SettleBookingPaymentUseCase`, usado por el aviso, la página de resultado y la revisión diaria.
7. **Servicios (Back):** `onlinePayment` y `depositPercent` en dominio, guardado, validación y presentadores. `paymentAvailable` combina la cuenta conectada y el plan.
8. **Protecciones del panel (Back):** reglas de edición, borrado y desconexión descritas en los criterios.
9. **Panel (Front):** "Pago online" en `ServicesTab.jsx`, y los datos de pago en `BookingsTable.jsx`.
10. **Reserva (Front):** importes en la tarjeta y el resumen, envío de `onlineAmount` y salida a Mercado Pago.
11. **Resultado y cancelación (Front):** rutas `/pago/:token` y `/n/:slug/pago/:token`, y el aviso en `CancelBooking.jsx`.
12. **Documentación y e2e:** `docs/booking-payments.md`, y los recorridos de pago aprobado y de horario vencido con el adaptador falso.

## Acceptance criteria

**Configuración**

- [ ] Un servicio guardado antes de esta spec se muestra como "No cobrar online" y se reserva igual que hoy.
- [ ] Una seña de 0, 100 o 12,5 responde `400` y no guarda nada.
- [ ] Activar el cobro en un servicio de precio 0, sin cuenta conectada o con plan Gratis responde error y no guarda nada.

**Importe**

- [ ] Un corte de $500 con seña del 50% y una barba de $300 sin cobro online piden $250 ahora y dejan $550 para el local.
- [ ] Un servicio de $10000 por hora con seña del 30%, reservado por 3 horas, pide $9000.
- [ ] Un `onlineAmount` distinto del calculado responde `409` y no guarda la reserva.

- [ ] Un negocio de Argentina cobra en `ARS` y uno de Uruguay en `UYU`, sin convertir el importe.

**Horario guardado**

- [ ] Con una reserva esperando pago, otro cliente no ve ese horario y no puede tomarlo.
- [ ] De dos reservas simultáneas del mismo horario, una con pago y otra sin pago, se guarda una sola.
- [ ] A los 15 minutos sin pago, el horario vuelve a ofrecerse sin que corra ninguna tarea.
- [ ] Si Mercado Pago no crea el cobro, el horario se libera en el momento y el cliente ve el error.
- [ ] Una reserva esperando pago no envía el email de confirmación ni recordatorios.

**Confirmación**

- [ ] Un pago aprobado confirma la reserva y envía una sola vez el email con un enlace de cancelación que funciona.
- [ ] Abrir la página de resultado sin haber pagado no confirma la reserva.
- [ ] Un aviso con firma inválida, vencida o ausente responde `401` y no cambia nada.
- [ ] Un aviso firmado con la clave del otro país responde `401` y no cambia nada.
- [ ] Un pago con otro importe, otra moneda, otra cuenta o de otra reserva no confirma la reserva y queda registrado en el log.
- [ ] El mismo aviso recibido dos veces, o a la vez que la página de resultado, confirma una sola vez.
- [ ] Si el aviso no llega, abrir la página de resultado confirma un pago aprobado.
- [ ] Si tampoco se abre la página, la revisión diaria lo confirma o lo devuelve.

**Pago tardío y devolución**

- [ ] Un pago aprobado después de los 15 minutos confirma la reserva si el horario sigue libre.
- [ ] Si otro cliente tomó el horario, el pago se devuelve completo y la página lo informa.
- [ ] Un segundo pago aprobado de la misma reserva se devuelve, y el primero se conserva.
- [ ] Repetir el aviso de un pago devuelto no crea otra devolución.
- [ ] Si la devolución falla, el aviso responde `5xx`, la devolución queda `pending` y se vuelve a intentar.

**Panel**

- [ ] El admin no puede reprogramar, confirmar ni borrar una reserva esperando pago: responde `409`. Sí puede cancelarla.
- [ ] Cancelar una reserva pagada no devuelve el dinero, y el panel muestra el monto y el número de pago.
- [ ] Desconectar la cuenta con reservas esperando pago responde `409`.
- [ ] Con la cuenta desconectada, en `reconnect_required` o con plan Gratis, los servicios que cobran online aparecen deshabilitados y `POST /api/bookings` responde `409`.
- [ ] Con la cuenta desconectada, los servicios sin cobro online se reservan normalmente.

**General**

- [ ] Un negocio no puede ver ni modificar pagos de otro.
- [ ] `tokenHash` y los tokens de Mercado Pago no aparecen en la API ni en los logs.
- [ ] Un pago de prueba real en el sandbox de cada país confirma una reserva de punta a punta, con la evidencia anotada en esta spec.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Sí: Checkout Pro.** El cliente paga en Mercado Pago y BookingApp no maneja datos de tarjetas.
- **No: formulario de tarjeta propio.** Suma seguridad y mantenimiento sin una necesidad actual.
- **Sí: seña en porcentaje.** También sirve para los servicios por horas, porque acompaña al precio final.
- **Sí: sumar lo que pide cada servicio.** Respeta la configuración de cada uno y permite combinarlos.
- **Sí: guardar el horario con una reserva `pending_payment`.** El índice único protege el horario en la misma colección.
- **No: una colección aparte para los horarios guardados.** Un índice único no abarca dos colecciones, y dos clientes podrían tomar el mismo horario.
- **Sí: vencer al consultar y al reservar.** El cron de Vercel corre una vez por día y no sirve para 15 minutos.
- **Sí: confirmar un pago tardío si el horario sigue libre.** El cliente ya pagó y quería esa reserva.
- **Sí: enviar `onlineAmount`.** El cliente nunca paga un importe distinto del que vio. Además, una app instalada con la versión anterior recibe un error en lugar de mostrar una reserva sin pagar como confirmada.
- **Sí: crear el `cancelToken` al confirmar.** Solo se guarda su hash, así que el valor original debe existir cuando se envía el email.
- **Sí: conservar las reservas `expired`.** Permiten identificar y resolver un pago tardío.
- **No: devolución automática al cancelar.** El negocio aplica su propia política. Las devoluciones automáticas cubren solo pagos que no dieron una reserva.
- **Sí: tratar el plan Gratis como una cuenta no disponible.** Es la misma regla: el negocio nunca recibe una reserva sin el pago que exigió.

## Risks

| Riesgo | Mitigación |
|---|---|
| Un aviso falso confirma una reserva sin pago | Firma obligatoria, y consulta del pago con el token del negocio antes de confirmar |
| El negocio no tiene saldo para una devolución automática | Queda `pending`, se reintenta y el panel la muestra para resolverla a mano |
| Un cliente guarda horarios sin pagar | Vencen a los 15 minutos, y `POST /api/bookings` ya tiene límite de pedidos |
| Mercado Pago aprueba un pago después del vencimiento | Se confirma si el horario sigue libre; si no, se devuelve |
| `binary_mode` rechaza pagos que necesitan revisión | Es el costo de una confirmación inmediata. El cliente puede reintentar con otro medio |
| Una consulta existente trata `expired` o `pending_payment` como confirmada | El paso 2 revisa todas las consultas por `status` antes de activar el cobro |
| Volver a la versión anterior del Back con reservas `expired` guardadas | Esa versión las cuenta como ocupadas. Antes hay que desactivar los cobros, resolver las pendientes y borrar las vencidas. Queda escrito en `docs/booking-payments.md` |
| La versión de MongoDB no admite `$in` en un índice parcial | Se comprueba en el paso 1, en Atlas y en el entorno de pruebas |

## Lo que **no** está en esta spec

- Devoluciones desde el panel o por plazo de cancelación.
- Pago del saldo online.
- Enlaces de pago para reservas ya creadas.
- Efectivo, comisión de la plataforma y facturación.

Cada una, si llega, va en su propia spec.
