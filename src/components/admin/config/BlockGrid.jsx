import { useEffect, useRef, useState } from 'react';
import { DAY_BLOCKS } from '../../../utils/schedule.js';

const CHIP = 'flex cursor-pointer items-center justify-center rounded-md border py-1 text-xs select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent touch:min-h-11';
const CHIP_ON = 'border-accent bg-accent/10 font-semibold text-text-primary';
const CHIP_OFF = 'border-table-line text-text-muted';

const indexOf = (element) => {
  const chip = element?.closest('[data-block]');
  return chip ? Number(chip.dataset.block) : -1;
};
// While a finger drags, every event targets the chip it started on: ask the page what is under it.
const underPointer = (event) => {
  const element = document.elementFromPoint(event.clientX, event.clientY);
  return event.currentTarget.contains(element) ? indexOf(element) : -1;
};

const paint = (blocks, from, to, mark) => {
  const [first, last] = from < to ? [from, to] : [to, from];
  return DAY_BLOCKS.filter((time, index) => (index >= first && index <= last ? mark : blocks.includes(time)));
};

/**
 * The 48 half hours of a day as checkboxes (SPEC 54). A tap or the keyboard toggles one; dragging gives
 * every block between the first one and the pointer the new state of the first one. Vertical swipes keep
 * scrolling the page on a phone (`touch-pan-y`), so there the drag is horizontal.
 *
 * `onChange` is called once, when the drag ends: a text around the grid that grew meanwhile would move
 * the grid under the pointer.
 */
export default function BlockGrid({ dayId, dayName, blocks, onChange }) {
  const [draft, setDraft] = useState(null); // the blocks while dragging
  const drag = useRef(null); // { from, to, mark, result, listeners } while the pointer is down
  const dragged = useRef(false); // the click that follows a drag must not toggle again

  const stop = () => {
    drag.current?.listeners.abort();
    drag.current = null;
  };
  useEffect(() => stop, []);

  const finish = () => {
    const { result } = drag.current;
    stop();
    if (!result) return;
    setDraft(null);
    onChange(result);
    // The click, if any, comes right after this event.
    setTimeout(() => { dragged.current = false; });
  };

  // The browser took the gesture, to scroll: nothing changes.
  const cancel = () => {
    stop();
    dragged.current = false;
    setDraft(null);
  };

  const handleDown = (event) => {
    const from = indexOf(event.target);
    if (event.button !== 0 || from < 0 || drag.current) return;
    const listeners = new AbortController();
    drag.current = { from, to: from, mark: !blocks.includes(DAY_BLOCKS[from]), result: null, listeners };
    // On the window: the pointer may be released outside of the grid.
    window.addEventListener('pointerup', finish, { signal: listeners.signal });
    window.addEventListener('pointercancel', cancel, { signal: listeners.signal });
  };

  const handleMove = (event) => {
    const current = drag.current;
    if (!current) return;
    const to = underPointer(event);
    if (to < 0 || to === current.to) return;
    current.to = to;
    current.result = paint(blocks, current.from, to, current.mark);
    dragged.current = true;
    setDraft(current.result);
  };

  const handleClick = (event) => {
    if (dragged.current) event.preventDefault();
  };

  return (
    <div
      role="group"
      aria-label={`Horas que atiende ${dayName}`}
      data-testid={`schedule-grid-${dayId}`}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onClickCapture={handleClick}
      className="grid touch-pan-y grid-cols-6 gap-1 sm:grid-cols-8 lg:grid-cols-12"
    >
      {DAY_BLOCKS.map((time, index) => {
        const marked = (draft ?? blocks).includes(time);
        return (
          <label key={time} data-block={index} className={`${CHIP} ${marked ? CHIP_ON : CHIP_OFF}`}>
            <input
              type="checkbox"
              data-testid={`schedule-block-${dayId}-${time}`}
              checked={marked}
              onChange={() => onChange(paint(blocks, index, index, !marked))}
              className="sr-only"
            />
            {time}
          </label>
        );
      })}
    </div>
  );
}
