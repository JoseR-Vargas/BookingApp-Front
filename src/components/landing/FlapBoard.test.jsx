import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FlapBoard, { boardBookings } from './FlapBoard.jsx';
import { BOARD_INTERVAL_MS, BOARD_ROWS, TRADES } from './landingContent.js';

const rows = (container) => [...container.querySelectorAll('[data-board-row]')];
const rowText = (row) => row.textContent.replace(/\s+/g, ' ').trim();

let observers;
class FakeObserver {
  constructor(callback) { this.callback = callback; observers.push(this); }
  observe(target) { this.target = target; }
  disconnect() {}
  fire(isIntersecting) { this.callback([{ target: this.target, isIntersecting }]); }
}

const originalMatchMedia = window.matchMedia;
const originalObserver = window.IntersectionObserver;
const setReducedMotion = (matches) => {
  window.matchMedia = () => ({ matches, addEventListener() {}, removeEventListener() {} });
};
const setVisibility = (state) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers();
  observers = [];
  setReducedMotion(false);
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = originalMatchMedia;
  window.IntersectionObserver = originalObserver;
  setVisibility('visible');
});

const advance = (ms) => act(() => { vi.advanceTimersByTime(ms); });

describe('boardBookings (SPEC 40)', () => {
  it('makes one booking per free time of every trade, never a taken one', () => {
    const bookings = boardBookings(TRADES);
    const free = TRADES.reduce((total, trade) => total + trade.slots.length - trade.taken.length, 0);
    expect(bookings).toHaveLength(free);
    bookings.forEach((booking) => {
      const trade = TRADES.find((item) => item.business === booking.business);
      expect(trade.taken).not.toContain(booking.time);
      expect(booking.service).toBe(trade.service);
    });
  });

  it('alternates the trades, so the board never shows one business only', () => {
    const [first, second] = boardBookings(TRADES);
    expect(first.business).not.toBe(second.business);
  });
});

describe('FlapBoard (SPEC 40): a live sample of bookings', () => {
  it('says it is a sample, visibly and to screen readers, and keeps the animated board hidden from them', () => {
    const { container } = render(<FlapBoard />);
    expect(screen.getByText('Ejemplo en vivo')).toBeVisible();
    expect(screen.getByText('Ejemplo de reservas que llegan a un negocio mientras atiende.')).toBeInTheDocument();
    expect(container.querySelector('[data-board]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[aria-live]')).toBeNull();
  });

  it(`shows ${BOARD_ROWS} confirmed bookings with time, service and business`, () => {
    const { container } = render(<FlapBoard />);
    expect(rows(container)).toHaveLength(BOARD_ROWS);
    const [first] = boardBookings(TRADES);
    expect(rowText(rows(container)[0])).toContain(first.time);
    expect(rowText(rows(container)[0])).toContain(first.service.toUpperCase());
    expect(rowText(rows(container)[0])).toContain(first.business.toUpperCase());
    expect(rowText(rows(container)[0])).toContain('CONFIRMADA');
  });

  it(`brings a new booking on top every ${BOARD_INTERVAL_MS / 1000} s and never shows more than ${BOARD_ROWS}`, () => {
    const { container } = render(<FlapBoard />);
    const before = rows(container).map(rowText);
    advance(BOARD_INTERVAL_MS);
    const after = rows(container).map(rowText);
    expect(after).toHaveLength(BOARD_ROWS);
    expect(after[0]).not.toBe(before[0]);
    expect(after.slice(1)).toEqual(before.slice(0, BOARD_ROWS - 1));
    advance(BOARD_INTERVAL_MS * 3);
    expect(rows(container)).toHaveLength(BOARD_ROWS);
  });

  it('flips the characters of a new row', () => {
    const { container } = render(<FlapBoard />);
    advance(BOARD_INTERVAL_MS);
    expect(rows(container)[0].querySelector('[data-flap]')).toHaveClass('motion-safe:animate-flap');
  });

  it('pauses while the board is off screen', () => {
    window.IntersectionObserver = FakeObserver;
    const { container } = render(<FlapBoard />);
    act(() => observers[0].fire(false));
    const before = rows(container).map(rowText);
    advance(BOARD_INTERVAL_MS * 2);
    expect(rows(container).map(rowText)).toEqual(before);
    act(() => observers[0].fire(true));
    advance(BOARD_INTERVAL_MS);
    expect(rows(container).map(rowText)[0]).not.toBe(before[0]);
  });

  it('pauses while the tab is hidden', () => {
    const { container } = render(<FlapBoard />);
    act(() => setVisibility('hidden'));
    const before = rows(container).map(rowText);
    advance(BOARD_INTERVAL_MS * 2);
    expect(rows(container).map(rowText)).toEqual(before);
    act(() => setVisibility('visible'));
    advance(BOARD_INTERVAL_MS);
    expect(rows(container).map(rowText)[0]).not.toBe(before[0]);
  });

  // SPEC 45 guards the initial read for the prerender; in a browser it still reads the tab.
  it('starts paused when the tab is already hidden on mount', () => {
    setVisibility('hidden');
    const { container } = render(<FlapBoard />);
    const before = rows(container).map(rowText);
    advance(BOARD_INTERVAL_MS * 2);
    expect(rows(container).map(rowText)).toEqual(before);
  });

  it('stays still with reduced motion: no new rows and no flips', () => {
    setReducedMotion(true);
    const { container } = render(<FlapBoard />);
    const before = rows(container).map(rowText);
    advance(BOARD_INTERVAL_MS * 3);
    expect(rows(container).map(rowText)).toEqual(before);
    expect(container.querySelector('.motion-safe\\:animate-flap')).toBeNull();
  });

  it('leaves no timer behind when it unmounts', () => {
    const { unmount } = render(<FlapBoard />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shows the pinned booking first, highlighted', () => {
    const pinned = { time: '11:00', service: 'Limpieza facial', business: 'Estudio Lumen' };
    const { container } = render(<FlapBoard pinned={pinned} />);
    const first = rows(container)[0];
    expect(first).toHaveAttribute('data-pinned', 'true');
    expect(rowText(first)).toContain('LIMPIEZA FACIAL');
    expect(rows(container)).toHaveLength(BOARD_ROWS);
    advance(BOARD_INTERVAL_MS);
    expect(rows(container)[0]).toHaveAttribute('data-pinned', 'true');
  });
});
