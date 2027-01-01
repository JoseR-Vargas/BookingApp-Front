// ===== HORARIOS DE ATENCIÓN =====
// The backend (GET /api/availability) owns the hours, the 30-minute grid and the start interval the
// admin chose: the booking UI renders the free start times it returns. This module only exists for the failure case, when that answer
// cannot be obtained and the UI would otherwise have nothing to offer. The hours themselves come
// from the catalog schedule (GET /api/catalog), never from hardcoded values.

const DEFAULT_INTERVAL_MINUTES = 30;
const BLOCK_MINUTES = 30;

const WEEKDAY = { closed: false, open: '09:00', close: '20:00' };

// Hours assumed only until the page has received a catalog (never the case while the booking flow is
// on screen: it renders once the catalog is ready). Same values the backend seeds.
const SEEDED_SCHEDULE = {
  weekly: {
    0: { closed: true }, 1: WEEKDAY, 2: WEEKDAY, 3: WEEKDAY, 4: WEEKDAY, 5: WEEKDAY,
    6: { closed: false, open: '09:00', close: '18:00' },
  },
  slotIntervalMinutes: DEFAULT_INTERVAL_MINUTES,
};

let catalogSchedule = SEEDED_SCHEDULE;

/**
 * Registers the schedule of the loaded catalog (called by CatalogProvider) so the fallback grid follows
 * the hours the admin configured. `null` goes back to the seeded hours.
 */
export function setFallbackSchedule(schedule) {
  catalogSchedule = schedule || SEEDED_SCHEDULE;
}

const formatTime = (minutes) => (
  String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
);

const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** The 48 half hours of a day, '00:00' to '23:30'. A block covers from its time to 30 minutes later. */
export const DAY_BLOCKS = Array.from({ length: 48 }, (_, index) => formatTime(index * BLOCK_MINUTES));

/**
 * Stretches a weekly entry is open (SPEC 54), whatever variant it is stored in: `open`/`close` or
 * `blocks` (blocks in a row are one stretch). `close` is '24:00' at the end of the day. Closed -> [].
 * The same rule as `intervalsOf` in the backend.
 * @returns {{open: string, close: string}[]}
 */
export function dayHours(day) {
  if (!day || day.closed) return [];
  if (!day.blocks) return [{ open: day.open, close: day.close }];
  const hours = [];
  for (const block of day.blocks) {
    const close = formatTime(toMinutes(block) + BLOCK_MINUTES);
    const last = hours[hours.length - 1];
    if (last && last.close === block) last.close = close;
    else hours.push({ open: block, close });
  }
  return hours;
}

/** The blocks a weekly entry attends; an `open`/`close` day reads as the blocks between them. */
export function dayBlocks(day) {
  const hours = dayHours(day);
  return DAY_BLOCKS.filter((time) => hours.some(({ open, close }) => time >= open && time < close));
}

/** '09:00–12:00 · 15:00–19:00', or 'Abierto las 24 horas' for a full day. */
export function formatHours(hours) {
  if (hours.length === 1 && hours[0].open === '00:00' && hours[0].close === '24:00') return 'Abierto las 24 horas';
  return hours.map(({ open, close }) => `${open}–${close}`).join(' · ');
}

/**
 * Start times of one weekly entry: the day's own `starts` list when the admin set one (SPEC 06),
 * otherwise one every `intervalMinutes` from the beginning of each stretch. Closed day -> []. The same
 * rule the backend applies (`offeredStarts`), without bookings or service duration: used by the admin
 * preview and by the failure-only fallback below.
 */
export function dayStartTimes(day, intervalMinutes = DEFAULT_INTERVAL_MINUTES) {
  if (!day || day.closed) return [];
  if (Array.isArray(day.starts) && day.starts.length > 0) return day.starts;
  return dayHours(day).flatMap(({ open, close }) => {
    const times = [];
    for (let minutes = toMinutes(open); minutes < toMinutes(close); minutes += intervalMinutes) {
      times.push(formatTime(minutes));
    }
    return times;
  });
}

/**
 * Failure-only fallback: every start time on the catalog's start interval (`startIntervalMinutes`,
 * 30 when the catalog does not report one), counted from the beginning of each stretch the day is open. It ignores bookings and service duration, so it is NOT a source of truth: the
 * backend still validates on create. Without a schedule for the day nothing is offered.
 *
 * @param {string} dateString 'YYYY-MM-DD'
 * @param {{weekly: Record<string, {closed: boolean, open?: string, close?: string, blocks?: string[]}>, slotIntervalMinutes?: number, startIntervalMinutes?: number}|null} [schedule]
 *   a catalog schedule (keys follow Date.getDay(): 0 = Sunday, hours are 'HH:mm'); defaults to the one
 *   registered with `setFallbackSchedule`
 * @returns {{closed: boolean, times: string[]}}
 */
export function getFallbackSchedule(dateString, schedule = catalogSchedule) {
  // Local-date construction from 'YYYY-MM-DD' (never `new Date('YYYY-MM-DD')`, which is UTC).
  const [year, month, day] = dateString.split('-').map(Number);
  const dayOfWeek = new Date(year, month - 1, day).getDay();

  const daySchedule = schedule && schedule.weekly && schedule.weekly[dayOfWeek];
  if (!daySchedule || daySchedule.closed) return { closed: true, times: [] };

  const interval = schedule.startIntervalMinutes || schedule.slotIntervalMinutes || DEFAULT_INTERVAL_MINUTES;
  return { closed: false, times: dayStartTimes(daySchedule, interval) };
}
