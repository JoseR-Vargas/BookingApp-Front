import { useEffect, useState } from 'react';
import { saveLocationSchedule, saveSchedule } from '../../../services/adminService.js';
import { scheduleFormSchema } from '../../../schemas/forms/schedule.schema.js';
import { validate } from '../../../schemas/validate.js';
import { toast } from '../../../ui/toast.js';
import { activeLocations, locationLabel } from '../../../utils/locations.js';
import { DAY_BLOCKS, dayBlocks, dayHours, dayStartTimes, formatHours } from '../../../utils/schedule.js';
import Card from '../Card.jsx';
import BlockGrid from './BlockGrid.jsx';
import { CONTROL, Field, FormError, SaveButton } from './configParts.jsx';

// Display order Monday..Sunday; `id` follows Date.getDay() (0 = Sunday), like the backend keys.
const DAYS = [
  { id: 1, name: 'Lunes' },
  { id: 2, name: 'Martes' },
  { id: 3, name: 'Miércoles' },
  { id: 4, name: 'Jueves' },
  { id: 5, name: 'Viernes' },
  { id: 6, name: 'Sábado' },
  { id: 0, name: 'Domingo' },
];

// Start interval offered to the public (SPEC 05): multiples of the 30-minute agenda grid, up to 8 hours.
const INTERVAL_OPTIONS = Array.from({ length: 16 }, (_, index) => (index + 1) * 30);
const DEFAULT_INTERVAL = 30;
const PREVIEW_LIMIT = 8;

const intervalLabel = (minutes) => {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

// A day without blocks is closed. A day stored with open/close reads as the blocks between them (SPEC 54).
function toFormState(schedule) {
  const weekly = (schedule && schedule.weekly) || {};
  return Object.fromEntries(DAYS.map(({ id }) => {
    const day = weekly[id] || { closed: true };
    return [id, {
      blocks: dayBlocks(day),
      // null = the day follows the general interval; a list = its own start times (SPEC 06).
      starts: Array.isArray(day.starts) && day.starts.length > 0 ? day.starts : null,
    }];
  }));
}

// What the backend stores for a day of the form.
const toDay = ({ blocks, starts }) => {
  if (blocks.length === 0) return { closed: true };
  return starts ? { closed: false, blocks, starts: [...starts].sort() } : { closed: false, blocks };
};

const toPayload = (days) => Object.fromEntries(DAYS.map(({ id }) => [id, toDay(days[id])]));

// A custom list never keeps a start outside the blocks; when none is left the day follows the interval.
const withBlocks = (day, blocks) => {
  const starts = (day.starts || []).filter((time) => blocks.includes(time));
  return { ...day, blocks, starts: starts.length > 0 ? starts : null };
};

const affectedMessage = (count) => (count === 1
  ? '1 reserva futura queda fuera del nuevo horario. No se modificó.'
  : `${count} reservas futuras quedan fuera del nuevo horario. No se modificaron.`);

/**
 * SPEC 08: with more than one active location the tab edits ONE location at a time (a selector picks it
 * and the save goes to that location's route); with a single one it is the original schedule form and
 * saves through the default schedule route.
 */
export default function ScheduleTab({ schedule: defaultSchedule, locations, services = [], onChanged }) {
  const choices = locations ? activeLocations({ locations }) : [];
  const several = choices.length > 1;
  const [locationId, setLocationId] = useState(() => (choices[0] ? choices[0].id : null));
  const location = several ? (choices.find((candidate) => candidate.id === locationId) || choices[0]) : null;
  const schedule = location ? location.schedule : defaultSchedule;

  const [days, setDays] = useState(() => toFormState(schedule));
  const [interval, setIntervalMinutes] = useState((schedule && schedule.startIntervalMinutes) || DEFAULT_INTERVAL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [affected, setAffected] = useState(0);

  // After a save the parent reloads the catalog: the form shows what the backend now holds.
  useEffect(() => {
    setDays(toFormState(schedule));
    setIntervalMinutes((schedule && schedule.startIntervalMinutes) || DEFAULT_INTERVAL);
  }, [schedule]);

  // The longest ACTIVE service tells the admin which interval makes sense (services of 3 h need 3 h turns).
  const longestService = services
    .filter((service) => service.active !== false)
    .reduce((longest, service) => Math.max(longest, service.duration || 0), 0);

  // What the public will see on the first open day, from the hours currently in the form.
  const previewDay = DAYS.find(({ id }) => days[id].blocks.length > 0);
  const previewCustom = previewDay && days[previewDay.id].starts;
  const previewTimes = previewDay ? previewCustom || dayStartTimes(toDay(days[previewDay.id]), interval) : [];

  const edit = (change) => {
    setDays(change);
    setAffected(0);
    setError('');
  };
  const update = (id, changes) => edit((current) => ({ ...current, [id]: { ...current[id], ...changes } }));
  const setBlocks = (id, blocks) => edit((current) => ({ ...current, [id]: withBlocks(current[id], blocks) }));
  const copyBlocks = (sourceId) => edit((current) => Object.fromEntries(
    DAYS.map(({ id }) => [id, withBlocks(current[id], current[sourceId].blocks)]),
  ));

  // Turning customization on starts from what the public sees today; off goes back to the interval.
  const toggleCustom = (id, enabled) => update(id, {
    starts: enabled ? dayStartTimes({ closed: false, blocks: days[id].blocks }, interval) : null,
  });

  const toggleStart = (id, time) => {
    const current = days[id].starts;
    update(id, { starts: current.includes(time) ? current.filter((item) => item !== time) : [...current, time].sort() });
  };

  // The other open days take this day's list, limited to what fits each day's hours.
  const copyStarts = (sourceId) => edit((current) => Object.fromEntries(DAYS.map(({ id }) => {
    const day = current[id];
    const fitting = current[sourceId].starts.filter((time) => day.blocks.includes(time));
    return [id, fitting.length > 0 ? { ...day, starts: fitting } : day];
  })));

  const changeInterval = (event) => {
    setIntervalMinutes(Number(event.target.value));
    setAffected(0);
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const problem = validate(scheduleFormSchema, DAYS.map(({ id, name }) => ({ name, ...days[id] })));
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError('');
    setAffected(0);
    try {
      const result = location
        ? await saveLocationSchedule(location.id, toPayload(days), interval)
        : await saveSchedule(toPayload(days), interval);
      if (result && result.affectedBookings > 0) setAffected(result.affectedBookings);
      else toast.success('Horarios guardados');
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <form onSubmit={handleSubmit} noValidate>
        {several && (
          <div className="mb-6 border-b border-table-line pb-6">
            <Field id="schedule-location" label="Local" className="max-w-md">
              <select id="schedule-location" data-testid="schedule-location" className={CONTROL} value={location.id} onChange={(event) => { setLocationId(event.target.value); setAffected(0); setError(''); }}>
                {choices.map((choice) => <option key={choice.id} value={choice.id}>{locationLabel(choice)}</option>)}
              </select>
            </Field>
            <p className="mt-1 text-xs text-text-muted">Cada local tiene su propio horario e intervalo.</p>
          </div>
        )}
        <div className="mb-6 border-b border-table-line pb-6">
          <Field id="schedule-interval" label="Intervalo entre turnos" className="max-w-xs">
            <select id="schedule-interval" data-testid="schedule-interval" className={CONTROL} value={interval} onChange={changeInterval}>
              {INTERVAL_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{intervalLabel(minutes)}</option>)}
            </select>
          </Field>
          {longestService > 0 && (
            <p className="mt-1 text-xs text-text-muted">Tu servicio más largo dura {longestService} min.</p>
          )}
          <p data-testid="schedule-interval-preview" className="mt-2 text-sm text-text-secondary">
            {previewDay ? (
              <>
                Así lo verá el público el {previewDay.name}:{' '}
                {previewTimes.length > 0
                  ? `${previewTimes.slice(0, PREVIEW_LIMIT).join(', ')}${previewTimes.length > PREVIEW_LIMIT ? ' …' : ''}`
                  : 'marca al menos una hora.'}
              </>
            ) : (
              'No hay días abiertos.'
            )}
          </p>
        </div>

        <p className="text-sm text-text-secondary">
          Marca las horas que atiendes cada día; arrastra para marcar varias seguidas. Un día sin horas queda cerrado.
        </p>
        <ul className="divide-y divide-table-line">
          {DAYS.map(({ id, name }) => {
            const day = days[id];
            const open = day.blocks.length > 0;
            return (
              <li key={id} className="py-4">
                <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="w-24 font-semibold text-text-primary">{name}</span>
                  <label htmlFor={`schedule-all-day-${id}`} className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary touch:min-h-11">
                    <input
                      id={`schedule-all-day-${id}`}
                      data-testid={`schedule-all-day-${id}`}
                      type="checkbox"
                      checked={day.blocks.length === DAY_BLOCKS.length}
                      onChange={(event) => setBlocks(id, event.target.checked ? DAY_BLOCKS : [])}
                      className="size-4 accent-[var(--color-accent)]"
                    />
                    <span>Todo el día<span className="sr-only"> {name}</span></span>
                  </label>
                  <span data-testid={`schedule-hours-${id}`} className="text-sm text-text-secondary">
                    {open ? formatHours(dayHours(toDay(day))) : 'Cerrado'}
                  </span>
                  <button
                    type="button"
                    data-testid={`schedule-copy-day-${id}`}
                    onClick={() => copyBlocks(id)}
                    className="cursor-pointer text-sm font-semibold text-accent hover:underline sm:ml-auto touch:min-h-11"
                  >
                    Copiar a todos los días{' '}<span className="sr-only">las horas de {name}</span>
                  </button>
                </div>
                <BlockGrid dayId={id} dayName={name} blocks={day.blocks} onChange={(blocks) => setBlocks(id, blocks)} />
                {open && (
                  <div className="mt-3">
                    <label htmlFor={`schedule-custom-${id}`} className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
                      <input
                        id={`schedule-custom-${id}`}
                        data-testid={`schedule-custom-${id}`}
                        type="checkbox"
                        checked={Boolean(day.starts)}
                        onChange={(event) => toggleCustom(id, event.target.checked)}
                        className="size-4 accent-[var(--color-accent)]"
                      />
                      <span>Elegir las horas de inicio de este día<span className="sr-only"> {name}</span></span>
                    </label>
                    {day.starts && (
                      <div className="mt-2">
                        <ul className="flex flex-wrap gap-2" aria-label={`Horas de inicio ${name}`}>
                          {day.blocks.map((time) => (
                            <li key={time}>
                              <label className={`cursor-pointer rounded-md border px-2 py-1 text-sm ${day.starts.includes(time) ? 'border-accent bg-accent/10 text-text-primary' : 'border-table-line text-text-muted'}`}>
                                <input
                                  type="checkbox"
                                  data-testid={`schedule-start-${id}-${time}`}
                                  checked={day.starts.includes(time)}
                                  onChange={() => toggleStart(id, time)}
                                  className="sr-only"
                                />
                                {time}
                              </label>
                            </li>
                          ))}
                        </ul>
                        <button type="button" data-testid={`schedule-copy-${id}`} onClick={() => copyStarts(id)} className="mt-2 text-sm font-semibold text-accent hover:underline">
                          Copiar a los otros días
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <FormError message={error} testId="schedule-error" />
        {affected > 0 && (
          <p role="status" data-testid="schedule-warning" className="mt-4 rounded-md border border-warning bg-warning/10 p-3 text-sm text-warning">
            {affectedMessage(affected)}
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <SaveButton saving={saving} testId="schedule-save">Guardar horarios</SaveButton>
        </div>
      </form>
    </Card>
  );
}
