# SPEC 61 — Foto de fondo en la cabecera de la portada

> **Status:** Implementado (2027-01-02); e2e completo 123/127, y las 4 restantes (`multi-tenant`, intermitente) en verde al repetirlas
> **Depends on:** SPEC 03, SPEC 04, SPEC 09, SPEC 18, SPEC 22, SPEC 53
> **Date:** 2027-01-02
> **Objective:** Que el admin ponga una foto de su negocio, atenuada, como fondo de la cabecera de su portada pública.

---

## Por qué existe esta spec

Pedido del dueño (2027-01-02): agregar en el fondo de la cabecera, detrás del título y del botón de reserva, una imagen del negocio que cargue el admin. "No como marca de agua pero si ese efecto con opacity". La foto debe ajustarse bien, teniendo en cuenta que la portada se usa sobre todo en el celular.

La cabecera ocupa toda la pantalla. En la PC es apaisada y en el celular es vertical, así que la misma foto se recorta distinto en cada caso.

Decisiones cerradas con el dueño (2027-01-02):

- **Una sola foto con punto de enfoque**, que indica qué parte debe verse siempre.
- **Tres niveles de intensidad:** Suave, Media e Intensa. Media por defecto.
- **Una foto chica se avisa, pero se permite.**
- **Se publica al tocar "Guardar"** en la pestaña "Portada", junto con los textos.

## Scope

**Dentro:**

- **Tarjeta "Foto de fondo"** en Configuración → Portada, con:
  - Botón para elegir la foto, cambiarla o quitarla.
  - Punto de enfoque: se toca la foto, o se usan dos controles deslizantes, "Horizontal" y "Vertical", que también funcionan con teclado.
  - Selector de intensidad con los tres niveles.
- **Condiciones de la foto:**

  | Condición | Regla |
  | --- | --- |
  | Formato | PNG, JPG o WebP |
  | Peso del original | hasta 10 MB |
  | Lado menor de menos de 800 px | se avisa y se permite |
  | Foto que se sube | JPEG, lado mayor de hasta 1600 px, hasta 200 KB |

- **Ajuste automático en el navegador:** reduce la foto sin recortarla ni deformarla. Nunca la agranda. El recorte lo hace la pantalla según el punto de enfoque.
- **Vista previa de la cabecera en dos formatos**, celular y PC, con la foto, el enfoque y la intensidad sin guardar.
- **Portada pública:** la foto cubre toda la cabecera, debajo de un velo con el color de fondo de la marca.
- **Lectura del texto:** la intensidad baja sola si los colores de la marca no dan contraste suficiente.
- **Backend:** guardar, servir y quitar la foto de cada negocio. Solo el rol `owner` la modifica.

**Fuera (para otras specs):**

- Una foto distinta para el celular y para la PC.
- Foto en otras secciones, en el login o en el panel.
- Carrusel, video o varias fotos.
- Zoom, recorte manual, filtros o rotación.
- Control libre de opacidad.
- Banco de imágenes o fotos generadas.
- Almacenamiento externo (Cloudinary, S3).
- Usar la foto como imagen al compartir el enlace (`og:image`).
- Formatos HEIC, AVIF, GIF o SVG.

## Data model

Sin colecciones nuevas. Se agrega un campo al documento de marca del negocio (Back):

```ts
type HeroIntensity = 'soft' | 'medium' | 'strong';

interface HeroImageSettings {
  focus: { x: number; y: number };  // integers from 0 to 100, percentage of the photo
  intensity: HeroIntensity;
}

// Branding.heroImage: HeroImage | null. Without the bytes.
interface HeroImage extends HeroImageSettings {
  updatedAt: Date;  // changes only with a new file
}

// Stored in BrandingRecord.heroImage
interface HeroImageRecord extends HeroImage {
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  data: Buffer;
}
```

**Sin migración:** un documento sin `heroImage` se lee como `null`.

Los bytes no viajan en la lectura de la marca. `find()` y las escrituras que devuelven la marca excluyen `heroImage.data`. Una lectura aparte entrega la imagen.

Cambios en la API:

| Ruta | Cambio |
| --- | --- |
| `GET /api/branding` | Suma `heroImage`: `{ url, focus, intensity }` o `null` |
| `GET /api/branding/hero-image` | Nueva y pública. Sirve la foto; `404` si no hay |
| `PUT /api/admin/branding/hero-image` | Nueva. Recibe `{ dataUrl?, focus, intensity }` |
| `DELETE /api/admin/branding/hero-image` | Nueva. Quita la foto |

Reglas:

- `url` es `/api/branding/hero-image?v=<updatedAt>`, con el mismo patrón que el logo.
- `PUT` sin `dataUrl` cambia solo el enfoque y la intensidad. Si no hay foto guardada, responde `400`.
- El tipo se comprueba por los primeros bytes, como en el logo.

Mensajes:

- Archivo no válido en el navegador: `La foto debe ser PNG, JPG o WebP de hasta 10 MB.`
- Archivo ilegible: `No pudimos leer la imagen. Usa un PNG, JPG o WebP.`
- Foto chica: `La foto es chica y puede verse borrosa. Recomendamos al menos 800 px en su lado menor.`
- Imagen rechazada por el backend: `La foto de fondo debe ser PNG, JPG o WebP de hasta 200 KB.`
- Enfoque o intensidad no válidos: `El ajuste de la foto de fondo no es válido.`
- Ajuste sin foto guardada: `Primero carga una foto de fondo.`

Intensidad, como opacidad de la foto sobre el color de fondo:

| Nivel | Valor | Opacidad máxima |
| --- | --- | --- |
| Suave | `soft` | 15 % |
| Media | `medium` | 25 % |
| Intensa | `strong` | 40 % |

La opacidad real es la mayor que, sin pasar ese tope, mantiene un contraste de 4.5:1 entre el color de texto y el fondo resultante. Se calcula para los dos peores casos: una foto blanca y una foto negra.

## Implementation plan

Cada paso lleva sus pruebas, escritas antes que el código. El Back se despliega antes que el Front.

1. **Dominio (Back):** tipos en `branding.ts`, errores en `branding.errors.ts` y reglas de la imagen y de sus ajustes en `hero-image.rules.ts`. La comprobación de tipo y peso se comparte con el logo.
2. **Guardado (Back):** campo en `branding.entity.ts`, `branding.mapper.ts`, los puertos y los repositorios de Mongo y en memoria. El contrato común comprueba que la marca se lee sin los bytes.
3. **API (Back):** casos de uso para guardar, leer y quitar, rutas en los dos controladores, entrada y presentador.
4. **Lectura (Front):** `heroImage` opcional en `branding.schema.js` y en `brandingState.jsx`. Funciones `saveHeroImage` y `deleteHeroImage` en `adminService.js`.
5. **Preparación de la foto (Front):** función nueva en `resizeImage.js`, que reutiliza la validación de la foto de perfil. Si el JPEG pasa de 200 KB, baja la calidad y después el tamaño.
6. **Portada (Front):** componente `HeroBackdrop.jsx` con la foto y el velo, y cálculo de la opacidad en `brandTheme.js`. `Hero.jsx` lo usa cuando hay foto.
7. **Panel (Front):** componente `HeroPhotoField.jsx` en `HomeTextsTab.jsx`, vista previa en celular y PC con el mismo `HeroBackdrop.jsx`, y guardado conjunto.
8. **Documentación y e2e:** `docs/tenancy.md`, `docs/atlas-limits.md` y un e2e que carga una foto, la ve en la portada a 390 px de ancho y la quita.

Detalles del paso 6:

- La foto es decorativa: `alt=""`, `object-fit: cover` y `object-position` con el punto de enfoque.
- Con foto no se muestra la trama de puntos.
- Con foto, la etiqueta, el título y la bajada usan el color de texto de la marca. El botón secundario lleva fondo sólido.
- La foto aparece con una transición breve al terminar de cargar. Con `prefers-reduced-motion` aparece sin transición.

Detalles del paso 7:

- "Guardar" envía solo lo que cambió: primero la foto y después los textos.
- Si una de las dos partes falla, se muestra el error y queda en el formulario lo que no se guardó.
- Quitar la foto también se publica al guardar.

## Acceptance criteria

- [x] Un negocio sin foto muestra la cabecera exactamente igual que hoy.
- [x] Elegir una foto la muestra en la vista previa y no cambia la portada pública hasta tocar "Guardar".
- [x] Al guardar y recargar la portada, la foto se ve detrás del texto con el enfoque y la intensidad elegidos.
- [x] Una foto de 4000 × 3000 px se sube como JPEG de 1600 × 1200 px o menos, sin deformarse y con 200 KB como máximo.
- [x] Una foto de 600 × 400 px muestra el aviso, se puede guardar y no se agranda.
- [x] Un SVG, un PDF o un archivo de más de 10 MB muestra el error y no se sube.
- [x] Una foto vertical tomada con el celular se muestra derecha.
- [x] El punto de enfoque queda visible en la portada a 390 × 844 px y a 1440 × 900 px.
- [x] El punto de enfoque se puede mover solo con el teclado.
- [x] Una prueba unitaria comprueba un contraste de al menos 4.5:1 en los tres niveles, con foto blanca y con foto negra, para la paleta por defecto y para una paleta con contraste mínimo.
- [x] Cambiar solo la intensidad no vuelve a subir la foto y conserva su `url`.
- [x] Quitar la foto y guardar devuelve la cabecera original, y `GET /api/branding/hero-image` responde `404`.
- [x] Si falla el guardado de los textos después de guardar la foto, se ve el error y los textos editados siguen en el formulario.
- [x] Guardar los textos, los colores o el logo conserva la foto.
- [x] `PUT` y `DELETE` responden `401` sin sesión y `403` con un rol distinto de `owner`.
- [x] `PUT` con un archivo cuyo contenido no coincide con su tipo responde `400` y no cambia nada.
- [x] La foto de un negocio no aparece en la portada de otro.
- [x] `GET /api/branding` no lee de Mongo los bytes de la foto.
- [x] Si la foto no carga, la cabecera se lee y el botón de reserva funciona.
- [x] El Front funciona con un Back anterior que no envía `heroImage`.
- [x] La portada no tiene desplazamiento horizontal a 320 px de ancho.
- [x] jest, `test:int`, vitest y e2e en verde.

## Decisions

- **Sí: una foto con punto de enfoque.** Resuelve el recorte en celular y PC sin pedir dos fotos.
- **No: dos fotos.** Da más control, pero duplica el trabajo del admin y el espacio en la base.
- **No: siempre centrada.** Corta lo importante cuando está a un costado.
- **Sí: tres niveles y no un control libre.** Es más simple y permite comprobar la lectura en cada nivel.
- **Sí: velo con el color de fondo de la marca.** La foto se integra a la paleta de cada negocio, clara u oscura.
- **Sí: limitar la intensidad según el contraste.** Con una paleta de poco contraste la foto se ve más suave, pero el texto se lee.
- **Sí: color de texto en la etiqueta cuando hay foto.** El acento solo garantiza 3:1 sobre el fondo liso, y la etiqueta es chica.
- **Sí: avisar y no rechazar las fotos chicas.** El velo disimula la falta de calidad.
- **Sí: publicar al guardar.** Los clientes no ven una foto a medio ajustar. El logo sigue publicándose al subirlo.
- **Sí: conservar la foto entera y no recortarla al subir.** Cambiar el enfoque no obliga a subirla otra vez.
- **Sí: guardar en Mongo, hasta 200 KB.** Es el límite de las demás imágenes y entra en el plan gratuito de Atlas.
- **Sí: leer la marca sin los bytes de la foto.** La marca se pide en cada visita, y la foto solo en la portada.
- **Sí: dos pedidos al guardar.** Reutiliza la ruta de textos de la SPEC 53 sin cambiar su contrato. Cada parte se puede reintentar sola.

## Risks

| Riesgo | Mitigación |
| --- | --- |
| La foto tiene texto o un logo que compite con el título | El velo la atenúa, y la vista previa lo muestra antes de publicar |
| Una paleta con contraste mínimo casi no deja ver la foto | La vista previa muestra el resultado real. El admin puede ajustar los colores en "Marca" |
| La foto demora la portada con una conexión lenta | Pesa hasta 200 KB, queda en caché y no bloquea el texto ni el botón |
| Las fotos ocupan espacio en Atlas | Una sola por negocio, que se reemplaza al cambiarla y cuenta en la cuota de la SPEC 22 |

## Lo que **no** está en esta spec

- Fotos distintas para celular y PC.
- Carrusel, video o fotos en otras secciones.
- Recorte manual, filtros o control libre de opacidad.
- Almacenamiento externo.
- La foto como imagen al compartir el enlace.

Cada una, si llega, va en su propia spec.
