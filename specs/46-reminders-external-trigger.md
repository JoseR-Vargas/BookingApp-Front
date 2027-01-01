# SPEC 46 — Los recordatorios salen en producción: un disparo externo cada 15 minutos

> **Status:** Implementado (2026-12-30), sin activar en producción: faltan `CRON_SECRET` y `API_BASE_URL` en GitHub. Las 9 ejecuciones del workflow fallaron por eso (revisado el 2027-01-01)
> **Depends on:** SPEC 24, SPEC 31
> **Date:** 2026-12-27
> **Objective:** Que un workflow de GitHub Actions dispare cada 15 minutos una ronda de recordatorios por HTTP, protegida con `CRON_SECRET`, que entre en el límite de tiempo de Vercel y que nunca corra dos veces a la vez.

---

## Por qué existe esta spec

En producción no sale ningún recordatorio (auditoría del 2026-12-27):

- `RemindersScheduler` (`src/reminders/infrastructure/scheduler/reminders-scheduler.ts:51-55`) arranca un `setInterval` en `onModuleInit`. En Vercel el proceso vive solo mientras atiende un request, así que el timer no corre.
- No hay ningún endpoint que dispare una ronda. `reminders.controller.ts` solo guarda la configuración.
- `vercel.json` tiene un solo cron (`/api/billing/reconcile`, diario).
- La spec 24 eligió "sin cron externo", y eso no funciona en serverless.

El plan Hobby de Vercel solo permite crons **una vez por día**, y una expresión más frecuente falla en el deploy (https://vercel.com/docs/cron-jobs/usage-and-pricing, consultado el 2026-12-27).

Decisiones cerradas con el dueño (2026-12-27):

- **Hosting:** Vercel Hobby (gratis).
- **Disparo:** GitHub Actions cada 15 minutos. El repo es público, así que los minutos de Actions no tienen costo.
- **Email:** sigue el proveedor actual (Gmail SMTP) hasta que el dueño decida cambiarlo.
- **Zona horaria:** sigue siendo una sola, Montevideo (`BUSINESS_TIMEZONE`).

## Scope

**Dentro:**

- Endpoint `GET /api/reminders/run`, protegido con el mismo `CronSecretGuard` del reconcile y exento del middleware de tenant.
- `CronSecretGuard` se mueve de `src/billing/infrastructure/http/` a `src/shared/infrastructure/http/cron-secret.guard.ts`. Billing y reminders lo importan desde ahí.
- La lógica de la ronda (recorrer los negocios activos, cada uno en su scope) sale de `RemindersScheduler` a un caso de uso nuevo: `src/reminders/application/use-cases/run-reminders-round.use-case.ts`.
- **Presupuesto de tiempo:** la ronda no empieza un negocio nuevo cuando ya pasó `REMINDERS_ROUND_BUDGET_MS` (8000 por defecto). Los negocios que quedan pendientes se toman en la ronda siguiente.
- **Cursor:** la ronda arranca desde el negocio donde terminó la anterior y da la vuelta. Así un negocio del final de la lista nunca queda siempre afuera.
- **Candado en MongoDB:** una ronda toma un lease de 60 s. Si ya hay otra corriendo (otra instancia, el timer local o un disparo manual), la nueva responde `skipped: "busy"` sin enviar nada.
- El timer en proceso queda solo fuera de Vercel (cuando `process.env.VERCEL !== '1'`), para `start:dev` y el e2e. Usa el mismo caso de uso y el mismo candado.
- Workflow `.github/workflows/reminders.yml` con `schedule: '*/15 * * * *'` y `workflow_dispatch`. Llama al endpoint con `curl -fsS` y `Authorization: Bearer ${{ secrets.CRON_SECRET }}`, a la URL `${{ vars.API_BASE_URL }}/api/reminders/run`.
- Docs: `docs/reminders.md` (cómo se dispara, variables y cómo probar a mano) y `docs/deployment.md` (secret y variable de GitHub).

**Fuera de scope (para futuras specs):**

- Cambiar el proveedor de email.
- Una zona horaria por negocio.
- Recordatorios por WhatsApp (el módulo se eliminó).
- Mover el backend a un host con proceso vivo.
- Migrar el cron de reconcile a GitHub Actions (el diario de Vercel alcanza).

## Data model

Colección nueva `reminder_rounds`, con un solo documento:

```ts
// reminder_rounds
{
  _id: 'global',
  lockedUntil: Date,          // lease: another round can start only after this instant
  cursorTenantId: string | null, // the first business of the next round
  lastRunAt: Date | null,
}
```

Puerto nuevo en `src/reminders/application/ports/reminder-round-lock.port.ts`:

```ts
interface ReminderRoundLock {
  acquire(now: Date, leaseMs: number): Promise<{ cursorTenantId: string | null } | null>; // null = busy
  release(cursorTenantId: string | null, now: Date): Promise<void>;
}
```

Respuesta del endpoint:

```ts
interface RemindersRoundReport {
  skipped: 'busy' | null;
  tenants: number;   // active businesses
  processed: number; // businesses processed in this round
  pending: number;   // left for the next round because of the budget
  sent: number;
  failed: number;
}
```

Variables nuevas: `REMINDERS_ROUND_BUDGET_MS` (opcional, 8000 por defecto). En GitHub: secret `CRON_SECRET` (el mismo valor que en Vercel) y variable `API_BASE_URL`.

## Implementation plan

1. Mover `CronSecretGuard` a `src/shared/infrastructure/http/` y actualizar el import de billing. Los tests del reconcile siguen en verde.
2. Crear el puerto `ReminderRoundLock`, su adaptador Mongo (`findOneAndUpdate` condicionado a `lockedUntil < now`, con upsert) y un adaptador en memoria para tests. Test de integración: dos `acquire` seguidos, el segundo devuelve `null`.
3. Crear `RunRemindersRoundUseCase`: candado, cursor, presupuesto y el recorrido por negocio que hoy está en `runRound`. Recibe el reloj inyectado. Tests unitarios: presupuesto agotado deja `pending`, el cursor da la vuelta, `busy` no envía.
4. `RemindersScheduler` delega en el caso de uso y no arranca el timer cuando `VERCEL === '1'`. Los tests del scheduler y el e2e siguen en verde.
5. `RemindersRunController` (`GET reminders/run`) con el guard, registrado en `reminders.module.ts` y exento en `tenancy.module.ts` (`api/reminders/run` y `reminders/run`, como el reconcile). Tests HTTP: 401 sin secret o con uno incorrecto, 200 con el reporte.
6. Workflow `.github/workflows/reminders.yml`. Un 401 o un 5xx hace fallar el job (`curl -f`), y GitHub avisa por email.
7. Actualizar `docs/reminders.md`, `docs/deployment.md` y la nota de la spec 24 que dice "sin cron externo".

## Acceptance criteria

- [x] `GET /api/reminders/run` sin `Authorization` responde 401 y no envía nada.
- [x] Con `CRON_SECRET` vacío en el entorno, cualquier llamada responde 401.
- [x] Con el secret correcto responde 200 con `skipped`, `tenants`, `processed`, `pending`, `sent` y `failed`.
- [x] Dos llamadas simultáneas: una procesa y la otra responde `skipped: "busy"`. Ningún recordatorio sale dos veces.
- [x] Con el presupuesto agotado, la ronda no empieza un negocio más y lo informa en `pending`. La ronda siguiente arranca por ese negocio.
- [x] Con `VERCEL=1`, `RemindersScheduler` no crea ningún `setInterval`.
- [x] Sin `VERCEL`, el timer local sigue enviando los recordatorios (e2e de la spec 24 en verde).
- [x] El endpoint responde aunque llegue sin `X-Tenant`.
- [x] `.github/workflows/reminders.yml` existe con `*/15 * * * *` y `workflow_dispatch`.
- [ ] Un disparo manual del workflow contra producción termina en verde y el log de Vercel muestra la ronda.
- [x] `src/architecture.spec.ts` sigue en verde: `domain/` y `application/` no importan `mongoose` ni `process.env`.
- [x] `npx tsc --noEmit` y `npx jest` en verde.

## Decisions

- **Sí:** GitHub Actions cada 15 min. Es gratis en un repo público y no suma una cuenta nueva. Como cada ventana queda abierta hasta la hora del turno, un disparo atrasado unos minutos igual envía el recordatorio.
- **No:** cron-job.org. Es más puntual, pero el secret viviría en una cuenta externa más.
- **No:** el cron diario de Vercel. Mandaría un solo envío por día y rompería la ventana de 2 h.
- **Sí:** candado en MongoDB con lease. La cadena de promesas actual solo serializa dentro de un proceso, y en Vercel puede haber varias instancias.
- **Sí:** presupuesto de 8 s con cursor. `maxDuration` es 10 s (`vercel.json:7`) y los envíos SMTP son secuenciales.
- **Sí:** mantener el timer fuera de Vercel. El desarrollo local y el e2e lo usan.
- **Sí:** mover `CronSecretGuard` a `shared`. Evita que reminders importe de billing.
- **No:** usar un `REMINDERS_TRIGGER` explícito. `VERCEL=1` ya lo define la plataforma.

## Risks

| Risk | Mitigation |
| --- | --- |
| GitHub desactiva los workflows programados de un repo público tras 60 días sin actividad | Lo documenta `docs/deployment.md`. GitHub avisa por email antes, y alcanza con reactivarlo desde la pestaña Actions. |
| GitHub atrasa o saltea disparos en horas de carga | Las ventanas siguen abiertas hasta la hora del turno. El disparo siguiente envía lo pendiente. |
| Un envío SMTP lento pasa los 10 s con un solo negocio | El presupuesto se mira antes de cada negocio. Un negocio a medias reintenta lo fallido en la ronda siguiente (el log por reserva ya evita duplicados). |
| Se filtra `CRON_SECRET` | Solo dispara rondas idempotentes y el reconcile. Se rota en Vercel y en GitHub a la vez. |

## What is **not** in this spec

- Cambiar el proveedor de email.
- Una zona horaria por negocio.
- Recordatorios por WhatsApp.
- Cambiar de hosting o de plan de Vercel.

Cada uno de estos, si llega, va en su propia spec.
