# SPEC 53 — El admin edita los textos de la portada de su negocio

> **Status:** Implementado (2026-12-31); e2e completo en verde (114/114)
> **Depends on:** SPEC 03, SPEC 09, SPEC 19
> **Date:** 2026-12-31
> **Objective:** Que el admin de cada negocio edite desde el panel los textos fijos de su portada pública `/n/<slug>`, y que un texto vacío vuelva al texto por defecto.

---

## Por qué existe esta spec

Pedido del dueño (2026-12-31): "tambien me gustaria que el usuario admin pudiese edityar la info de la landing page inicial donde entran a reservar la cita la pag ppal que puedan edityar los textos."

Es la segunda de las tres specs del pedido "reservas para cualquier tipo de negocio" (la SPEC 52 es la primera). Hoy la portada usa textos pensados para una peluquería o consultorio ("Profesionales certificados…", tarjetas "Consultoría", "Servicios Estándar", "Premium"), que no sirven para cualquier negocio.

Decisiones cerradas con el dueño (2026-12-31):

- **Se editan todos los textos fijos de la portada.**
- **Un texto vacío muestra el texto por defecto actual**, y cada campo tiene "Restaurar texto original".
- **Pestaña nueva "Portada" en Configuración**, separada de "Marca", con vista previa.
- **Texto plano con largo máximo**, sin HTML ni enlaces.

## Scope

**Dentro:**

- **Textos editables** (texto por defecto actual entre comillas):

  | Clave | Dónde | Por defecto | Máx. |
  | --- | --- | --- | --- |
  | `heroEyebrow` | etiqueta sobre el título | "Reservas Online" | 40 |
  | `heroTitle` | título | el nombre del negocio; si no hay, "Tu tiempo, nuestra prioridad" | 60 |
  | `heroSubtitle` | bajada | "Reserva tu cita de forma rápida y sencilla. Profesionales certificados y atención personalizada." | 200 |
  | `reserveButton` | botón de la cabecera | "Reservar Cita" | 30 |
  | `servicesTitle` | título de la sección | "Profesionales a tu servicio" | 60 |
  | `servicesSubtitle` | bajada de la sección | "Soluciones adaptadas a tus necesidades" | 120 |
  | `cards[0..2].title` | título de cada tarjeta | "Consultoría", "Servicios Estándar", "Premium" | 40 |
  | `cards[0..2].text` | texto de cada tarjeta | los tres textos actuales | 160 |
  | `servicesButton` | botón de la sección | "Reservar Cita Ahora" | 30 |
  | `footerTagline` | lema del pie | "Tu tiempo, nuestra prioridad." | 80 |

- **Backend:**
  - `GET /api/branding` agrega `homeTexts` con solo los campos guardados (los vacíos no viajan).
  - `PUT /api/admin/branding/home-texts` (sesión de admin del negocio) guarda el objeto completo.
  - Cada campo se recorta con trim. Vacío = no guardado. Se valida largo y tipo con zod y se rechazan caracteres de control.
- **Front:**
  - La portada usa el texto guardado o, si no hay, el por defecto. Todo se muestra como texto (React escapa); nunca `dangerouslySetInnerHTML`.
  - Pestaña "Portada" en Configuración: un campo por texto, con el por defecto como placeholder, contador de caracteres, "Restaurar texto original" por campo, "Guardar" y vista previa de la cabecera y la sección.
  - Al guardar, toast "Portada guardada".
- Es la caché de la marca existente: el cambio se ve al recargar la portada, con la misma demora que la marca.

**Fuera:**

- Agregar, quitar o reordenar secciones o tarjetas (siempre son 3 tarjetas).
- Ocultar bloques.
- Editar imágenes de la portada (el logo ya se edita en Marca).
- Formato enriquecido, enlaces o saltos de línea.
- Textos del flujo de reserva, de los correos o de la landing del SaaS (`/`).
- Varios idiomas.

## Data model

Sin colecciones nuevas. En el documento de marca del negocio (SPEC 09):

```ts
HomeTexts {
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  reserveButton?: string;
  servicesTitle?: string;
  servicesSubtitle?: string;
  cards?: [HomeCardText, HomeCardText, HomeCardText];
  servicesButton?: string;
  footerTagline?: string;
}
HomeCardText { title?: string; text?: string }
```

- `Branding.homeTexts: HomeTexts`, `{}` por defecto. Los negocios existentes no tienen el campo y se leen como `{}`.
- Los textos por defecto viven en el front (`homeDefaults.js`): el backend guarda solo lo que el admin escribió.

## Implementation plan

1. **Dominio de `branding` (RED/GREEN):** `validateHomeTexts(body)` devuelve `Result` con los textos normalizados (trim, vacíos fuera) o el primer campo roto con su mensaje. Largos de la tabla.
2. **Persistencia y caso de uso:** `homeTexts` en la entidad y el mapper, más el caso de uso `SaveHomeTexts`. Contract test del repositorio de marca con textos guardados en Mongo y en memoria.
3. **HTTP:** `PUT /api/admin/branding/home-texts` con zod, y `homeTexts` en `GET /api/branding`. Tests HTTP: 401 sin sesión, 400 por largo, 200 y lectura pública.
4. **Front:**
   - `homeDefaults.js`.
   - `Hero`, `ServicesSection` y `Footer` leen el texto guardado o el por defecto.
   - Pestaña `HomeTextsTab` en `ConfigSection`, con vista previa y "Restaurar texto original".
5. **Docs y e2e:** el admin cambia el título y la bajada, la portada los muestra, y al restaurar vuelve el texto original.

## Acceptance criteria

- [ ] `PUT /api/admin/branding/home-texts` sin sesión responde 401.
- [ ] Con sesión, guardar `{ heroSubtitle: "Canchas de pádel por hora" }` responde 200, y `GET /api/branding` devuelve ese `homeTexts.heroSubtitle`.
- [ ] Un campo más largo que su máximo responde 400 con el nombre del campo.
- [ ] Un campo con `<script>` se guarda como texto y la portada lo muestra literal, sin ejecutarlo.
- [ ] Un campo guardado vacío o con solo espacios no viaja, y la portada muestra el texto por defecto.
- [ ] La portada de un negocio sin `homeTexts` se ve exactamente igual que hoy.
- [ ] La pestaña "Portada" muestra cada campo con el texto por defecto como placeholder, y "Restaurar texto original" lo deja vacío.
- [ ] Los textos de un negocio no aparecen en la portada de otro.
- [ ] jest, `test:int`, vitest y e2e en verde; `architecture.spec.ts` en verde.

## Decisions

- **Dentro de la marca y no una colección aparte:** es configuración visual del negocio, se lee en el mismo `GET /api/branding` y usa la misma caché.
- **El backend no conoce los textos por defecto:** cambiar un texto por defecto es un cambio de front, sin migrar datos.
- **Vacío = por defecto:** la portada nunca queda con huecos.
- **Texto plano:** cero riesgo de inyección; el formato enriquecido queda fuera.
- **Tres tarjetas fijas:** editar textos sí, cambiar la estructura de la portada no.

## Risks

- **Textos por defecto que dicen "profesionales":** un negocio sin profesionales (SPEC 52) los ve hasta que los edita. Se acepta; el admin los cambia en la pestaña.
- **Caché de la marca:** si la caché del front o del backend tarda, el admin puede creer que no se guardó. La vista previa y el toast lo muestran al instante.
