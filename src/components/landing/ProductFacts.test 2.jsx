import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductFacts, { COUNT_MS } from './ProductFacts.jsx';

let observers;
class FakeObserver {
  constructor(callback) { this.callback = callback; observers.push(this); }
  observe(target) { this.target = target; }
  disconnect() { this.disconnected = true; }
  fire(isIntersecting) { this.callback([{ target: this.target, isIntersecting }]); }
}

const originalMatchMedia = window.matchMedia;
const originalObserver = window.IntersectionObserver;
const setReducedMotion = (matches) => {
  window.matchMedia = () => ({ matches, addEventListener() {}, removeEventListener() {} });
};

beforeEach(() => {
  vi.useFakeTimers();
  observers = [];
  window.IntersectionObserver = FakeObserver;
  setReducedMotion(false);
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = originalMatchMedia;
  window.IntersectionObserver = originalObserver;
});

const shown = () => screen.getAllByTestId('fact-value').map((node) => node.textContent);
const advance = (ms) => act(() => { vi.advanceTimersByTime(ms); });

describe('ProductFacts (SPEC 40): true facts that count when they appear', () => {
  it('has the final phrases in the DOM from the start, for screen readers', () => {
    render(<ProductFacts />);
    ['21 días gratis', '4 rubros', '24 h reservando', '0 mensajes a mano']
      .forEach((phrase) => expect(screen.getByText(phrase)).toHaveClass('sr-only'));
  });

  it('waits at the start values until it is on screen', () => {
    render(<ProductFacts />);
    advance(COUNT_MS * 2);
    expect(shown()).toEqual(['0', '0', '0 h', '30']);
  });

  it('counts to the final values once it is on screen', () => {
    render(<ProductFacts />);
    act(() => observers[0].fire(true));
    advance(COUNT_MS / 2);
    const [days] = shown();
    expect(Number(days)).toBeGreaterThan(0);
    expect(Number(days)).toBeLessThan(21);
    advance(COUNT_MS);
    expect(shown()).toEqual(['21', '4', '24 h', '0']);
  });

  it('counts only once', () => {
    render(<ProductFacts />);
    act(() => observers[0].fire(true));
    advance(COUNT_MS * 2);
    expect(observers[0].disconnected).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(shown()).toEqual(['21', '4', '24 h', '0']);
  });

  it('shows the final values without counting with reduced motion', () => {
    setReducedMotion(true);
    render(<ProductFacts />);
    expect(shown()).toEqual(['21', '4', '24 h', '0']);
    act(() => observers[0]?.fire(true));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves no timer behind when it unmounts mid-count', () => {
    const { unmount } = render(<ProductFacts />);
    act(() => observers[0].fire(true));
    advance(COUNT_MS / 3);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
