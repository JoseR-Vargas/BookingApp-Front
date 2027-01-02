# SPEC 60 — País y moneda de cada negocio

> **Status:** Aprobado
> **Depends on:** SPEC 03, SPEC 18, SPEC 21, SPEC 27, SPEC 51
> **Date:** 2027-01-01
> **Objective:** Que cada negocio tenga un país, Uruguay o Argentina, que define su moneda.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-01): "Esta plataforma debe quedar para aceptar negocios desde argentina y uruguay".

Hoy un negocio no guarda su país. Las SPEC 58 y 59 lo necesitan para elegir la aplicación de Mercado Pago y la moneda del cobro. **Esta spec se implementa antes que ellas.**

Decisiones cerradas con el dueño (2027-01-01):

- El país se elige al crear el negocio.
- Después solo lo cambia el dueño de la plataforma, desde `/owner`.
- El cambio se bloquea si el negocio tiene reservas o conectó Mercado Pago.
- Los planes se cobran en Argentina en `ARS`, con precios propios y en otra spec.
- El registro público acepta Argentina cuando esa otra spec esté lista.

## Scope

**Dentro:**

- **País en cada negocio:** `UY` o `AR`. Los negocios actuales quedan en Uruguay.
- **Moneda derivada del país:** `UYU` o `ARS`. No se guarda ni se elige aparte.
- **Registro público (`/empezar`):** campo "País", obligatorio cuando hay más de uno habilitado. Con uno solo, el campo no se muestra.
- **Países habilitados en el registro:** variable `SIGNUP_COUNTRIES`, con `UY` por defecto.
- **Alta desde `/owner/negocios`:** campo "País" con los dos países, sin depender de `SIGNUP_COUNTRIES`. Permite probar con negocios argentinos antes de abrir el registro.
- **Detalle del negocio en `/owner`:** muestra el país y permite cambiarlo.
- **Página del negocio:** el ejemplo del teléfono en el formulario de reserva usa `+598` o `+54`.

**Fuera (para otras specs):**

- Cobrar los planes en `ARS`.
- Conectar Mercado Pago y cobrar reservas (SPEC 58 y 59).
- Otros países.
- Convertir importes entre monedas.
- Zona horaria por negocio.
- Validar el teléfono según el país.
- Textos legales o de la portada por país.

## Data model

Sin colecciones nuevas. Regla pura en `src/shared/domain/country.ts` (Back):

```ts
type Country = 'UY' | 'AR';
type Currency = 'UYU' | 'ARS';

const CURRENCY_OF: Record<Country, Currency> = { UY: 'UYU', AR: 'ARS' };
```

`Tenant` y `NewTenant` suman un campo:

```ts
country: Country;  // absent in the store = 'UY'
```

**Sin migración:** el mapper lee como `UY` un negocio guardado sin país.

Cambios en la API:

| Ruta | Cambio |
|---|---|
| `GET /api/signup/countries` | Nueva y pública, sin negocio. Devuelve los países habilitados |
| `POST /api/signup` | Acepta `country`. Sin él, usa el único país habilitado; si hay varios, responde `400` |
| `POST /api/platform/tenants` | Exige `country` |
| `GET /api/platform/tenants` y su detalle | Suman `country` |
| `PATCH /api/platform/tenants/:id/country` | Nueva. Recibe `{ country }` |
| `GET /api/branding` | Suma `country` y `currency` |

Errores nuevos:

- `400`, país desconocido o no habilitado: `El país no está disponible.`
- `409`, el negocio tiene reservas de cualquier estado: `No se puede cambiar el país: el negocio ya tiene reservas.`
- `409`, el negocio tiene una cuenta conectada: `No se puede cambiar el país: el negocio ya conectó Mercado Pago.` Esta comprobación se suma en la SPEC 58, donde nace la cuenta.

## Implementation plan

Cada paso lleva sus pruebas, escritas antes que el código.

1. **Dominio y guardado (Back):** `country.ts`, el campo en `tenant.ts`, `tenant.entity.ts` y `tenant.mapper.ts`, y `country` en `TenantService.create`.
2. **Registro (Back):** lectura de `SIGNUP_COUNTRIES`, validación en el alta pública y ruta de países habilitados.
3. **Plataforma (Back):** país en el alta, el listado, el detalle y el cambio de país, con registro en la auditoría existente.
4. **Lectura pública (Back):** `country` y `currency` en la respuesta de `GET /api/branding`.
5. **Registro (Front):** campo "País" en `Signup.jsx`.
6. **Dueño (Front):** campo "País" en `NewBusinessForm.jsx`, y el dato con su cambio en el detalle de `/owner/negocios`.
7. **Página del negocio (Front):** `brandingState.jsx` y `branding.schema.js` aceptan los campos como opcionales, y `ClientFormStep.jsx` muestra el ejemplo de teléfono.
8. **Documentación y e2e:** `.env.example`, `docs/signup.md`, `docs/platform.md` y un e2e que crea un negocio argentino desde `/owner`.

## Acceptance criteria

- [ ] Un negocio guardado antes de esta spec responde `UY` y `UYU`, y funciona igual que hoy.
- [ ] Sin `SIGNUP_COUNTRIES`, el registro no muestra "País" y crea negocios de Uruguay.
- [ ] Sin `SIGNUP_COUNTRIES`, `POST /api/signup` con `country: 'AR'` responde `400` y no crea nada.
- [ ] Con `SIGNUP_COUNTRIES=UY,AR`, el registro pide el país y crea un negocio argentino con moneda `ARS`.
- [ ] Con los dos países habilitados, registrarse sin `country` responde `400` y no reclama el correo de la prueba.
- [ ] Un valor desconocido en `SIGNUP_COUNTRIES` impide arrancar y nombra la variable.
- [ ] El dueño de la plataforma crea un negocio argentino desde `/owner` aunque el registro público solo acepte Uruguay.
- [ ] El dueño de la plataforma cambia el país de un negocio sin reservas.
- [ ] Cambiar el país de un negocio con una reserva, aunque esté cancelada, responde `409` y no cambia nada.
- [ ] Un admin de un negocio no puede cambiar el país por la API.
- [ ] El formulario de reserva muestra `+54` en un negocio argentino y `+598` en uno uruguayo.
- [ ] El Front funciona con un Back anterior que no envía `country`.
- [ ] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Sí: moneda derivada del país.** Evita combinaciones inválidas, como un negocio de Uruguay que cobra en `ARS`.
- **No: moneda editable por el negocio.** Mercado Pago cobra en la moneda del país de la cuenta.
- **Sí: solo el dueño de la plataforma cambia el país.** Es una corrección poco frecuente y afecta al dinero.
- **Sí: bloquear el cambio si hay reservas.** Los importes guardados pasarían a leerse en otra moneda.
- **Sí: `SIGNUP_COUNTRIES`.** Permite abrir Argentina sin desplegar código, cuando sus planes se puedan cobrar.
- **Sí: seguir mostrando los precios con `$`.** Es el símbolo de las dos monedas, y cada página muestra un solo negocio.
- **No: zona horaria por negocio.** Uruguay y Argentina usan hoy UTC-3, así que `BUSINESS_TIMEZONE` sirve para los dos.
- **No: detectar el país por IP.** Puede fallar, y un país equivocado define mal la moneda.

## Risks

| Riesgo | Mitigación |
|---|---|
| Un negocio argentino termina la prueba sin poder pagar su plan | El registro público no acepta Argentina hasta que exista el cobro en `ARS` |
| Uno de los países cambia su hora oficial | Haría falta una zona horaria por negocio, en otra spec |
| Entra una reserva mientras se cambia el país | El cambio lo hace el dueño a mano y es poco frecuente. Se comprueba justo antes de guardar |

## Lo que **no** está en esta spec

- Cobro de los planes en `ARS`.
- Cobro de las reservas.
- Otros países, conversión de moneda y zona horaria por negocio.

Cada una, si llega, va en su propia spec.
