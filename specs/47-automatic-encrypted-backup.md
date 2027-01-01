# SPEC 47 — Backup diario automático y cifrado de la base de producción

> **Status:** Implementado (2026-12-30), sin activar en producción: falta `MONGO_URI` en GitHub, y hay que confirmar `BACKUP_AGE_RECIPIENT`. Las 3 ejecuciones del workflow fallaron por eso y todavía no hay ningún backup (revisado el 2027-01-01)
> **Depends on:** SPEC 22
> **Date:** 2026-12-27
> **Objective:** Que un workflow de GitHub Actions haga todos los días un dump de la base de producción, lo cifre con una clave pública del dueño y lo guarde 30 días como artifact, y que `npm run db:restore` sepa restaurarlo.

---

## Por qué existe esta spec

Atlas free no hace backups automáticos (`docs/atlas-limits.md:3-5`). `npm run db:backup` existe, pero es manual y necesita `mongodump` en la máquina de quien lo corre. Hoy, si se pierde o se corrompe un dato, no hay de dónde recuperarlo.

Decisiones cerradas con el dueño (2026-12-27):

- **Dónde corre:** GitHub Actions.
- **Dónde se guarda:** artifact de GitHub, **cifrado** con una clave del dueño.
- **Frecuencia y retención:** diario, 30 días.
- **Permisos:** el dueño autoriza configurar lo necesario. Si falta un permiso o un MCP, se le pide.

El repo `JoseR-Vargas/BookingApp-Back` es **público**, y cualquier usuario logueado en GitHub puede descargar sus artifacts. Por eso el cifrado es obligatorio, no opcional.

## Scope

**Dentro:**

- Workflow `.github/workflows/db-backup.yml`:
  - `schedule: '0 7 * * *'`, que son las 04:00 de Montevideo, y `workflow_dispatch`.
  - Instala MongoDB Database Tools y `age`.
  - Corre `mongodump --uri "$MONGO_URI" --archive --gzip` y pasa la salida por pipe a `age -r "$BACKUP_AGE_RECIPIENT"`. El dump sin cifrar nunca toca el disco.
  - Sube `bookingapp-<YYYY-MM-DD>.archive.gz.age` con `actions/upload-artifact` y `retention-days: 30`.
  - Falla si el archivo cifrado pesa menos de 1 KB (dump vacío).
  - Enmascara `MONGO_URI` con `::add-mask::` y nunca la imprime.
  - Permisos mínimos: `permissions: { contents: read }`.
- `src/scripts/db-backup.ts`: el restore acepta además un archivo `.archive.gz` y arma `mongorestore --archive=<file> --gzip --drop --nsInclude=<db>.*`. Mantiene la confirmación `--yes` y el mismo chequeo de base.
- Docs `docs/atlas-limits.md`, sección "Backup and restore":
  - cómo generar el par de claves con `age-keygen`;
  - dónde guardar la clave privada (fuera del repo y de la máquina de desarrollo, por ejemplo en un gestor de contraseñas);
  - cómo descargar un artifact (`gh run download`), descifrarlo (`age -d -i key.txt`) y restaurarlo.
- **Configuración de GitHub**, hecha con `gh` y la autorización del dueño:
  - secret `MONGO_URI`, que carga el dueño porque el agente no lee `.env`;
  - variable `BACKUP_AGE_RECIPIENT` con la clave pública.
- **Simulacro:** un disparo manual, una descarga, el descifrado y la restauración en una base `booking_restore_test`, verificando que tenga las colecciones.

**Fuera de scope (para futuras specs):**

- Guardar los backups fuera de GitHub (R2/S3) o más de 30 días.
- Backups incrementales o point-in-time.
- Restauración automática.
- Rotación de la clave `age`.

## Data model

No introduce estructuras de datos en la aplicación.

Formato del archivo: `bookingapp-<YYYY-MM-DD>.archive.gz.age`. Es un archive de `mongodump` comprimido con gzip y cifrado con `age` para un solo destinatario.

Configuración nueva en GitHub:

```yaml
secrets:
  MONGO_URI: mongodb+srv://...   # the production database, with its name in the path
vars:
  BACKUP_AGE_RECIPIENT: age1...  # public key; the private key never enters GitHub
```

## Implementation plan

1. En `db-backup.ts`, soporte de restore desde un archivo `.archive.gz`, con tests del plan (args exactos, `--yes` obligatorio, archivo inexistente rechazado). El restore desde carpeta sigue igual, con su test.
2. Crear `.github/workflows/db-backup.yml` con dump, cifrado, chequeo de tamaño y upload. Validarlo con `actionlint`, si está disponible.
3. El dueño genera el par de claves con `age-keygen` y guarda la privada. El agente carga la variable `BACKUP_AGE_RECIPIENT` con `gh variable set` y el dueño carga el secret `MONGO_URI` con `gh secret set MONGO_URI`.
4. Disparo manual con `gh workflow run db-backup.yml`, en verde, y el artifact listado.
5. Simulacro: descargar, descifrar y restaurar en `booking_restore_test`, contar las colecciones y después borrar esa base y los archivos locales.
6. Actualizar `docs/atlas-limits.md` y `docs/deployment.md`.

## Acceptance criteria

- [x] `.github/workflows/db-backup.yml` existe con `0 7 * * *`, `workflow_dispatch`, `retention-days: 30` y `permissions: contents: read`.
- [ ] Un disparo manual termina en verde y deja un artifact `bookingapp-<fecha>.archive.gz.age`.
- [ ] El log del workflow no muestra la URI ni las credenciales.
- [ ] El artifact descargado no se puede leer sin la clave privada: `gzip -t` falla sobre él.
- [ ] Descifrado y restaurado en `booking_restore_test`, tiene las mismas colecciones que producción.
- [x] `npm run db:restore -- <archivo>.archive.gz` sin `--yes` no ejecuta nada.
- [ ] Con un dump vacío, el job falla.
- [x] `npm run db:backup` desde carpeta sigue funcionando, con sus tests en verde.
- [x] `npx tsc --noEmit` y `npx jest` en verde.

## Decisions

- **Sí:** artifact cifrado con `age`. Es gratis, no suma cuentas y la clave pública puede estar en GitHub sin riesgo.
- **No:** artifact sin cifrar. El repo es público y cualquiera logueado lo descarga.
- **No:** commit en un repo privado. Los datos de clientes quedarían para siempre en el historial.
- **No:** R2/S3 por ahora. Suma una cuenta y credenciales nuevas, y 30 días alcanzan.
- **Sí:** `age` en lugar de `gpg`. Una sola clave, sin keyring y con un comando simple.
- **Sí:** el pipe directo `mongodump | age`. El dump sin cifrar nunca existe en el runner.
- **Sí:** las 04:00 de Montevideo. Es la hora de menos reservas.

## Risks

| Risk | Mitigation |
| --- | --- |
| Se pierde la clave privada | Los backups quedan ilegibles. La doc pide guardarla en un gestor de contraseñas y probarla en el simulacro. |
| La IP de los runners de GitHub no está en el access list de Atlas | Si Atlas ya permite `0.0.0.0/0` (lo que usa Vercel) no cambia nada. Si no, falla el paso 4 y se ajusta el access list. |
| GitHub desactiva el workflow tras 60 días sin actividad | GitHub avisa por email antes. Se documenta cómo reactivarlo. |
| El dump crece y el job tarda | Atlas free tiene un tope de 0.5 GB, y un dump de ese tamaño entra en los límites de Actions. |

## What is **not** in this spec

- Almacenamiento fuera de GitHub.
- Retención de más de 30 días.
- Backups incrementales o point-in-time.
- Restauración automática.

Cada uno de estos, si llega, va en su propia spec.
