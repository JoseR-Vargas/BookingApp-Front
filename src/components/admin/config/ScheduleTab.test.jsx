import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCHEDULE, SERVICES } from '../../../test/catalogFixture.js';

vi.mock('../../../services/adminService.js', () => ({ saveSchedule: vi.fn(), saveLocationSchedule: vi.fn() }));
vi.mock('../../../ui/toast.js', () => ({
  toast: { show: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import { saveLocationSchedule, saveSchedule } from '../../../services/adminService.js';
import { toast } from '../../../ui/toast.js';
import { DAY_BLOCKS } from '../../../utils/schedule.js';
import ScheduleTab from './ScheduleTab.jsx';

let onChanged;

function setup(props = {}) {
  onChanged = vi.fn();
  render(<ScheduleTab schedule={SCHEDULE} services={SERVICES} onChanged={onChanged} {...props} />);
  return userEvent.setup();
}

const block = (id, time) => screen.getByTestId(`schedule-block-${id}-${time}`);
const hours = (id) => screen.getByTestId(`schedule-hours-${id}`);
const allDay = (id) => screen.getByTestId(`schedule-all-day-${id}`);
const range = (open, close) => DAY_BLOCKS.filter((time) => time >= open && time < close);
const openDay = (open, close) => ({ closed: false, blocks: range(open, close) });

const weeklyWith = (overrides) => ({ ...SCHEDULE.weekly, ...overrides });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ScheduleTab form', () => {
  it('renders the 7 days with 48 blocks each; a day stored with open/close is shown as its blocks', () => {
    setup();

    for (let day = 0; day <= 6; day += 1) {
      expect(within(screen.getByTestId(`schedule-grid-${day}`)).getAllByRole('checkbox')).toHaveLength(48);
    }
    expect(hours(1)).toHaveTextContent('09:00–20:00');
    expect(block(1, '08:30')).not.toBeChecked();
    expect(block(1, '09:00')).toBeChecked();
    expect(block(1, '19:30')).toBeChecked();
    expect(block(1, '20:00')).not.toBeChecked();
    expect(hours(0)).toHaveTextContent('Cerrado');
  });

  it('names each grid and its controls after the day', () => {
    setup();

    const monday = screen.getByRole('group', { name: 'Horas que atiende Lunes' });
    expect(within(monday).getByRole('checkbox', { name: '00:00' })).toBe(block(1, '00:00'));
    expect(within(monday).getByRole('checkbox', { name: '23:30' })).toBe(block(1, '23:30'));
    expect(screen.getByLabelText('Todo el día Lunes')).toBe(allDay(1));
    expect(screen.getByRole('button', { name: 'Copiar a todos los días las horas de Lunes' })).toBeInTheDocument();
  });

  it('loads a day of blocks with a gap', () => {
    setup({ schedule: { ...SCHEDULE, weekly: weeklyWith({ 1: { closed: false, blocks: [...range('09:00', '12:00'), ...range('15:00', '19:00')] } }) } });

    expect(hours(1)).toHaveTextContent('09:00–12:00 · 15:00–19:00');
    expect(block(1, '12:00')).not.toBeChecked();
    expect(block(1, '15:00')).toBeChecked();
  });

  it('"Todo el día" marks the 48 blocks and unchecking it leaves none', async () => {
    const user = setup();

    await user.click(allDay(1));
    expect(within(screen.getByTestId('schedule-grid-1')).getAllByRole('checkbox', { checked: true })).toHaveLength(48);
    expect(hours(1)).toHaveTextContent('Abierto las 24 horas');

    await user.click(block(1, '03:00'));
    expect(allDay(1)).not.toBeChecked();
    await user.click(block(1, '03:00'));
    expect(allDay(1)).toBeChecked();

    await user.click(allDay(1));
    expect(within(screen.getByTestId('schedule-grid-1')).queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
    expect(hours(1)).toHaveTextContent('Cerrado');
  });
});

describe('ScheduleTab drag', () => {
  const original = document.elementFromPoint;
  afterEach(() => { document.elementFromPoint = original; });

  // jsdom has no layout: the pointer is "over" the block the test says.
  const over = (id, time) => { document.elementFromPoint = () => block(id, time); };
  const grid = (id) => screen.getByTestId(`schedule-grid-${id}`);
  const down = (id, time) => { over(id, time); fireEvent.pointerDown(block(id, time), { button: 0, buttons: 1 }); };
  const move = (id, time) => { over(id, time); fireEvent.pointerMove(grid(id), { buttons: 1 }); };

  const marked = (id) => within(grid(id)).queryAllByRole('checkbox', { checked: true }).map((input) => input.labels[0].textContent);

  it('marks every block from the first one to the pointer, follows it back and publishes on release', () => {
    setup();

    down(0, '10:00');
    move(0, '12:00');
    expect(marked(0)).toEqual(range('10:00', '12:30'));
    move(0, '11:00');
    expect(marked(0)).toEqual(range('10:00', '11:30'));
    // Nothing around the grid changes yet: it could move the grid under the finger.
    expect(hours(0)).toHaveTextContent('Cerrado');

    fireEvent.pointerUp(document.body); // released outside of the grid
    expect(hours(0)).toHaveTextContent('10:00–11:30');
    move(0, '15:00');
    expect(marked(0)).toEqual(range('10:00', '11:30'));
  });

  it('unmarks when it starts on a marked block', () => {
    setup();

    down(1, '14:30');
    move(1, '12:00');
    fireEvent.pointerUp(grid(1));
    expect(hours(1)).toHaveTextContent('09:00–12:00 · 15:00–20:00');
  });

  it('the click that ends a drag does not toggle the block again', () => {
    setup();

    down(0, '10:00');
    move(0, '10:30');
    move(0, '10:00');
    fireEvent.pointerUp(grid(0));
    fireEvent.click(block(0, '10:00'));
    expect(block(0, '10:00')).toBeChecked();
  });

  it('changes nothing when the browser takes the gesture to scroll', () => {
    setup();

    down(0, '10:00');
    move(0, '12:00');
    fireEvent.pointerCancel(grid(0));
    expect(marked(0)).toEqual([]);
    expect(hours(0)).toHaveTextContent('Cerrado');
  });
});

describe('ScheduleTab save', () => {
  it('sends the 7 days as blocks (or closed) and toasts success without a warning', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.click(block(6, '12:00'));
    await user.click(allDay(5));
    await user.click(allDay(4));
    await user.click(allDay(4));
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    expect(saveSchedule).toHaveBeenCalledWith({
      0: { closed: true },
      1: openDay('09:00', '20:00'),
      2: openDay('09:00', '20:00'),
      3: openDay('09:00', '20:00'),
      4: { closed: true },
      5: { closed: false, blocks: DAY_BLOCKS },
      6: { closed: false, blocks: [...range('09:00', '12:00'), ...range('12:30', '18:00')] },
    }, 30);
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(screen.queryByTestId('schedule-warning')).not.toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  it('"Copiar a todos los días" gives the grid of a day to the rest, closed days included', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.click(block(1, '13:00'));
    await user.click(screen.getByTestId('schedule-copy-day-1'));
    await user.click(screen.getByTestId('schedule-save'));

    const weekly = saveSchedule.mock.calls[0][0];
    for (let day = 0; day <= 6; day += 1) {
      expect(weekly[day]).toEqual({ closed: false, blocks: [...range('09:00', '13:00'), ...range('13:30', '20:00')] });
    }
  });

  it('warns with the number of affected future bookings (and does not toast success)', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 3 });

    await user.click(screen.getByTestId('schedule-save'));

    const warning = await screen.findByTestId('schedule-warning');
    expect(warning).toHaveTextContent('3 reservas futuras quedan fuera del nuevo horario. No se modificaron.');
    expect(toast.success).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalled();
  });

  it('uses the singular for one affected booking', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 1 });

    await user.click(screen.getByTestId('schedule-save'));

    expect(await screen.findByTestId('schedule-warning')).toHaveTextContent(
      '1 reserva futura queda fuera del nuevo horario. No se modificó.',
    );
  });

  it('shows the backend 400 message', async () => {
    const user = setup();
    saveSchedule.mockRejectedValue(new Error('day 1: open must be earlier than close'));

    await user.click(screen.getByTestId('schedule-save'));

    expect(await screen.findByTestId('schedule-error')).toHaveTextContent('day 1: open must be earlier than close');
    expect(onChanged).not.toHaveBeenCalled();
    expect(screen.getByTestId('schedule-save')).toBeEnabled();
  });

  it('disables the save button with a spinner label while saving', async () => {
    const user = setup();
    saveSchedule.mockImplementation(() => new Promise(() => {}));

    await user.click(screen.getByTestId('schedule-save'));

    expect(screen.getByTestId('schedule-save')).toBeDisabled();
    expect(screen.getByTestId('schedule-save')).toHaveTextContent('Guardando...');
  });

  it('clears a previous warning when the user edits again', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 2 });
    await user.click(screen.getByTestId('schedule-save'));
    await screen.findByTestId('schedule-warning');

    await user.click(block(2, '10:00'));

    expect(screen.queryByTestId('schedule-warning')).not.toBeInTheDocument();
  });
});

describe('ScheduleTab reflects a saved schedule', () => {
  it('re-syncs the form when the parent hands over a new schedule', () => {
    const { rerender } = render(<ScheduleTab schedule={SCHEDULE} onChanged={() => {}} />);
    const next = { ...SCHEDULE, weekly: weeklyWith({ 1: { closed: true } }) };

    rerender(<ScheduleTab schedule={next} onChanged={() => {}} />);

    expect(hours(1)).toHaveTextContent('Cerrado');
  });
});


describe('ScheduleTab start interval', () => {
  const interval = () => screen.getByTestId('schedule-interval');
  const preview = () => screen.getByTestId('schedule-interval-preview');

  it('has a labeled "Intervalo entre turnos" selector from 30 minutes to 8 hours in 30-minute steps', () => {
    setup();

    expect(screen.getByLabelText('Intervalo entre turnos')).toBe(interval());
    const options = within(interval()).getAllByRole('option');
    expect(options).toHaveLength(16);
    expect(options.map((option) => option.value)).toEqual(Array.from({ length: 16 }, (_, index) => String((index + 1) * 30)));
    expect(options.slice(0, 4).map((option) => option.textContent)).toEqual(['30 min', '1 h', '1 h 30 min', '2 h']);
    expect(options[15].textContent).toBe('8 h');
  });

  it('defaults to 30 minutes for a schedule without the field, and shows the saved value otherwise', () => {
    const first = render(<ScheduleTab schedule={SCHEDULE} services={SERVICES} onChanged={() => {}} />);
    expect(interval()).toHaveValue('30');
    first.unmount();

    render(<ScheduleTab schedule={{ ...SCHEDULE, startIntervalMinutes: 180 }} services={SERVICES} onChanged={() => {}} />);
    expect(interval()).toHaveValue('180');
  });

  it('hints the duration of the longest service', () => {
    setup();

    expect(screen.getByText('Tu servicio más largo dura 90 min.')).toBeInTheDocument();
  });

  it('shows no hint when there are no services', () => {
    setup({ services: [] });

    expect(screen.queryByText(/Tu servicio más largo/)).not.toBeInTheDocument();
  });

  it('previews the start times of the first open day and follows the chosen interval', async () => {
    const user = setup();

    expect(preview()).toHaveTextContent('Lunes');
    expect(preview()).toHaveTextContent('09:00, 09:30, 10:00, 10:30, 11:00, 11:30, 12:00, 12:30');

    await user.selectOptions(interval(), '180');

    expect(preview()).toHaveTextContent('09:00, 12:00, 15:00, 18:00');
    expect(preview()).not.toHaveTextContent('09:30');
  });

  it('follows the blocks edited in the same form, from the beginning of each stretch', async () => {
    const user = setup();

    for (const time of ['09:00', '09:30', '10:00', '12:00']) await user.click(block(1, time));
    await user.selectOptions(interval(), '60');

    expect(preview()).toHaveTextContent('10:30, 11:30, 12:30, 13:30');
  });

  it('says so when every day is closed', async () => {
    const closed = { ...SCHEDULE, weekly: Object.fromEntries(Object.keys(SCHEDULE.weekly).map((day) => [day, { closed: true }])) };
    setup({ schedule: closed });

    expect(preview()).toHaveTextContent('No hay días abiertos');
  });

  it('saves the chosen interval together with the hours', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.selectOptions(interval(), '180');
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    expect(saveSchedule).toHaveBeenCalledWith(expect.objectContaining({ 1: openDay('09:00', '20:00') }), 180);
  });

  it('re-syncs the selector when the parent hands over a new schedule', () => {
    const { rerender } = render(<ScheduleTab schedule={SCHEDULE} services={SERVICES} onChanged={() => {}} />);

    rerender(<ScheduleTab schedule={{ ...SCHEDULE, startIntervalMinutes: 120 }} services={SERVICES} onChanged={() => {}} />);

    expect(interval()).toHaveValue('120');
  });
});

describe('ScheduleTab starts per day', () => {
  const custom = (id) => screen.getByTestId(`schedule-custom-${id}`);
  const chip = (id, time) => screen.getByTestId(`schedule-start-${id}-${time}`);
  const withMonday = (starts) => ({
    ...SCHEDULE,
    weekly: { ...SCHEDULE.weekly, 1: { closed: false, open: '09:00', close: '20:00', starts } },
  });

  it('shows no chips until a day is customized, and none for a closed day', () => {
    setup();

    expect(custom(1)).not.toBeChecked();
    expect(screen.queryByTestId('schedule-start-1-09:00')).not.toBeInTheDocument();
    expect(screen.queryByTestId('schedule-custom-0')).not.toBeInTheDocument();
  });

  it('customizing starts from the times the interval offers, one chip per 30 minutes of the day', async () => {
    const user = setup();

    await user.selectOptions(screen.getByTestId('schedule-interval'), '180');
    await user.click(custom(1));

    expect(chip(1, '09:00')).toBeChecked();
    expect(chip(1, '12:00')).toBeChecked();
    expect(chip(1, '09:30')).not.toBeChecked();
    expect(chip(1, '19:30')).not.toBeChecked();
    expect(screen.queryByTestId('schedule-start-1-20:00')).not.toBeInTheDocument();
  });

  it('loads the saved list of a day', () => {
    setup({ schedule: withMonday(['09:00', '14:00']) });

    expect(custom(1)).toBeChecked();
    expect(chip(1, '14:00')).toBeChecked();
    expect(chip(1, '09:30')).not.toBeChecked();
    expect(custom(2)).not.toBeChecked();
  });

  it('saves the marked starts of that day only, sorted; other days send none', async () => {
    const user = setup();
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.selectOptions(screen.getByTestId('schedule-interval'), '180');
    await user.click(custom(1));
    await user.click(chip(1, '16:00'));
    await user.click(chip(1, '12:00'));
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    const [weekly] = saveSchedule.mock.calls[0];
    expect(weekly[1].starts).toEqual(['09:00', '15:00', '16:00', '18:00']);
    expect(weekly[2]).toEqual(openDay('09:00', '20:00'));
  });

  it('"Usar el intervalo general" (unchecking) sends the day without a list', async () => {
    const user = setup({ schedule: withMonday(['10:00']) });
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.click(custom(1));
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    expect(saveSchedule.mock.calls[0][0][1]).toEqual(openDay('09:00', '20:00'));
  });

  it('blocks saving a customized day with no starts marked', async () => {
    const user = setup({ schedule: withMonday(['10:00']) });

    await user.click(chip(1, '10:00'));
    await user.click(screen.getByTestId('schedule-save'));

    expect(saveSchedule).not.toHaveBeenCalled();
    expect(screen.getByTestId('schedule-error')).toHaveTextContent('Lunes: marca al menos una hora o usa el intervalo general');
  });

  it('drops the starts left outside when the hours of the day change', async () => {
    const user = setup({ schedule: withMonday(['09:00', '12:00', '18:00']) });
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.click(block(1, '18:00'));
    expect(screen.queryByTestId('schedule-start-1-18:00')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    expect(saveSchedule.mock.calls[0][0][1].starts).toEqual(['09:00', '12:00']);
  });

  it('goes back to the interval when no start of the list is left inside the hours', async () => {
    const user = setup({ schedule: withMonday(['12:00']) });

    await user.click(block(1, '12:00'));

    expect(custom(1)).not.toBeChecked();
    expect(screen.getByTestId('schedule-interval-preview')).toHaveTextContent('09:00, 09:30');
  });

  it('copies the starts of a day to the other open days, keeping only what fits their hours', async () => {
    const user = setup({ schedule: withMonday(['09:00', '12:00', '19:00']) });
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    await user.click(screen.getByTestId('schedule-copy-1'));
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    const [weekly] = saveSchedule.mock.calls[0];
    expect(weekly[2].starts).toEqual(['09:00', '12:00', '19:00']);
    expect(weekly[4].starts).toEqual(['09:00', '12:00', '19:00']);
    expect(weekly[6].starts).toEqual(['09:00', '12:00']); // Saturday closes at 18:00
    expect(weekly[0]).toEqual({ closed: true });
  });

  it('previews the first open day with its own list', () => {
    setup({ schedule: withMonday(['09:00', '12:00', '16:00']) });

    expect(screen.getByTestId('schedule-interval-preview')).toHaveTextContent('09:00, 12:00, 16:00');
    expect(screen.getByTestId('schedule-interval-preview')).not.toHaveTextContent('09:30');
  });
});

describe('ScheduleTab with several locations (SPEC 08)', () => {
  const centro = {
    ...SCHEDULE,
    startIntervalMinutes: 60,
    weekly: { ...SCHEDULE.weekly, 1: { closed: false, open: '10:00', close: '14:00' } },
  };
  const LOCATIONS = [
    { id: 'principal', name: 'Principal', address: 'Calle 1', active: true, schedule: SCHEDULE },
    { id: 'centro', name: 'Centro', address: '', active: true, schedule: centro },
    { id: 'viejo', name: 'Viejo', address: '', active: false, schedule: SCHEDULE },
  ];

  it('has no selector with a single location, and saves through the default schedule route', async () => {
    const user = setup({ locations: [LOCATIONS[0]] });
    saveSchedule.mockResolvedValue({ schedule: SCHEDULE, affectedBookings: 0 });

    expect(screen.queryByLabelText('Local')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveSchedule).toHaveBeenCalledTimes(1));
    expect(saveLocationSchedule).not.toHaveBeenCalled();
  });

  it('offers the active locations and shows the hours of the chosen one', async () => {
    const user = setup({ locations: LOCATIONS });

    const selector = screen.getByLabelText('Local');
    expect(within(selector).getAllByRole('option').map((o) => o.textContent)).toEqual(['Principal — Calle 1', 'Centro']);
    expect(hours(1)).toHaveTextContent('09:00–20:00');

    await user.selectOptions(selector, 'centro');

    expect(hours(1)).toHaveTextContent('10:00–14:00');
    expect(screen.getByTestId('schedule-interval')).toHaveValue('60');
  });

  it('saves the schedule of the chosen location only', async () => {
    const user = setup({ locations: LOCATIONS });
    saveLocationSchedule.mockResolvedValue({ schedule: centro, affectedBookings: 0 });

    await user.selectOptions(screen.getByLabelText('Local'), 'centro');
    await user.click(block(1, '14:00'));
    await user.click(screen.getByTestId('schedule-save'));

    await waitFor(() => expect(saveLocationSchedule).toHaveBeenCalledTimes(1));
    const [id, weekly, interval] = saveLocationSchedule.mock.calls[0];
    expect(id).toBe('centro');
    expect(weekly[1]).toEqual(openDay('10:00', '14:30'));
    expect(interval).toBe(60);
    expect(saveSchedule).not.toHaveBeenCalled();
  });

  it('keeps the chosen location after the parent reloads the catalog', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ScheduleTab schedule={SCHEDULE} locations={LOCATIONS} services={SERVICES} onChanged={() => {}} />);
    await user.selectOptions(screen.getByLabelText('Local'), 'centro');

    // A refresh hands over fresh objects for the same data.
    rerender(<ScheduleTab schedule={SCHEDULE} locations={LOCATIONS.map((location) => ({ ...location }))} services={SERVICES} onChanged={() => {}} />);

    expect(screen.getByLabelText('Local')).toHaveValue('centro');
    expect(hours(1)).toHaveTextContent('10:00–14:00');
  });
});
