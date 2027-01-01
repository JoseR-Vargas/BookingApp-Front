import { useId } from 'react';
import { formatDuration } from '../../utils/format.js';
import { FIELD_LABEL, HELP_TEXT } from './fieldStyles.js';

const STEP_MINUTES = 30;

const STEP_BUTTON =
  'inline-flex size-11 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-accent bg-transparent text-accent transition-colors duration-150 hover:bg-accent-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40';

/** How long a service by the hour is booked (SPEC 56): half an hour at a time, inside its limits. */
export default function HoursPicker({ minutes, min, max, onChange }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`} className="mb-4">
      <span id={`${id}-label`} className={FIELD_LABEL}>Cantidad de horas</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Quitar media hora"
          className={STEP_BUTTON}
          disabled={minutes <= min}
          onClick={() => onChange(minutes - STEP_MINUTES)}
        >
          <i aria-hidden="true" className="fas fa-minus" />
        </button>
        <output data-testid="chosen-hours" aria-live="polite" className="min-w-28 text-center text-[1.25rem] font-bold text-text-primary">
          {formatDuration(minutes)}
        </output>
        <button
          type="button"
          aria-label="Agregar media hora"
          className={STEP_BUTTON}
          disabled={minutes >= max}
          onClick={() => onChange(minutes + STEP_MINUTES)}
        >
          <i aria-hidden="true" className="fas fa-plus" />
        </button>
      </div>
      <div id={`${id}-help`} className={HELP_TEXT}>
        De {formatDuration(min)} a {formatDuration(max)}, de a media hora
      </div>
    </div>
  );
}
