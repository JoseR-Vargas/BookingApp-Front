import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import useInView from './useInView.js';

let observers;

class FakeObserver {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.targets = new Set();
    observers.push(this);
  }
  observe(target) { this.targets.add(target); }
  unobserve(target) { this.targets.delete(target); }
  disconnect() { this.targets.clear(); this.disconnected = true; }
  fire(isIntersecting) {
    this.callback([...this.targets].map((target) => ({ target, isIntersecting })));
  }
}

const original = window.IntersectionObserver;
beforeEach(() => {
  observers = [];
  window.IntersectionObserver = FakeObserver;
});
afterEach(() => { window.IntersectionObserver = original; });

function Probe({ options }) {
  const [ref, inView] = useInView(options);
  return <p ref={ref}>{inView ? 'visible' : 'hidden'}</p>;
}

describe('useInView (SPEC 40)', () => {
  it('starts out of view and follows the observer', () => {
    render(<Probe />);
    expect(screen.getByText('hidden')).toBeInTheDocument();
    act(() => observers[0].fire(true));
    expect(screen.getByText('visible')).toBeInTheDocument();
    act(() => observers[0].fire(false));
    expect(screen.getByText('hidden')).toBeInTheDocument();
  });

  it('with `once`, stays in view and stops observing after the first time', () => {
    render(<Probe options={{ once: true }} />);
    act(() => observers[0].fire(true));
    expect(observers[0].disconnected).toBe(true);
    act(() => observers[0].callback([{ isIntersecting: false }]));
    expect(screen.getByText('visible')).toBeInTheDocument();
  });

  it('passes the root margin to the observer', () => {
    render(<Probe options={{ rootMargin: '0px 0px -10% 0px' }} />);
    expect(observers[0].options).toMatchObject({ rootMargin: '0px 0px -10% 0px' });
  });

  it('disconnects on unmount', () => {
    const { unmount } = render(<Probe />);
    unmount();
    expect(observers[0].disconnected).toBe(true);
  });

  // SPEC 45 guards the initial read for the prerender; in a browser the first render is still "out of view".
  it('starts out of view on the first render where IntersectionObserver exists', () => {
    const seen = [];
    function FirstRender() {
      const [ref, inView] = useInView();
      seen.push(inView);
      return <p ref={ref} />;
    }
    render(<FirstRender />);
    expect(seen[0]).toBe(false);
  });

  it('counts as in view where IntersectionObserver does not exist', () => {
    window.IntersectionObserver = undefined;
    render(<Probe />);
    expect(screen.getByText('visible')).toBeInTheDocument();
  });
});
