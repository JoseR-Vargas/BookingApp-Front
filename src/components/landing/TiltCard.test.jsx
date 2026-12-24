import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import TiltCard, { MAX_TILT_DEG } from './TiltCard.jsx';

const original = window.matchMedia;
afterEach(() => { window.matchMedia = original; });

/** `fine`: a mouse is present; `reduced`: the person asked for reduced motion. */
const setMedia = ({ fine, reduced }) => {
  window.matchMedia = (query) => ({
    matches: query.includes('pointer: fine') ? fine : query.includes('reduced-motion') ? reduced : false,
    addEventListener() {},
    removeEventListener() {},
  });
};

const renderCard = () => {
  render(<TiltCard><p>card</p></TiltCard>);
  const card = screen.getByTestId('tilt-card');
  card.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100 });
  return card;
};

const angles = (card) => {
  const x = Number(card.style.transform.match(/rotateX\((-?[\d.]+)deg\)/)?.[1]);
  const y = Number(card.style.transform.match(/rotateY\((-?[\d.]+)deg\)/)?.[1]);
  return { x, y };
};

describe('TiltCard (SPEC 40)', () => {
  it('with a mouse, leans toward the pointer, never past the maximum', () => {
    setMedia({ fine: true, reduced: false });
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0, pointerType: 'mouse' });
    const corner = angles(card);
    expect(Math.abs(corner.x)).toBeLessThanOrEqual(MAX_TILT_DEG);
    expect(Math.abs(corner.y)).toBeLessThanOrEqual(MAX_TILT_DEG);
    expect(corner.y).toBeGreaterThan(0);
    expect(corner.x).toBeGreaterThan(0);
    expect(MAX_TILT_DEG).toBe(6);
  });

  it('moves the glow with the pointer', () => {
    setMedia({ fine: true, reduced: false });
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 50, clientY: 25, pointerType: 'mouse' });
    expect(card.style.getPropertyValue('--glow-x')).toBe('25%');
    expect(card.style.getPropertyValue('--glow-y')).toBe('25%');
  });

  it('goes back to flat when the pointer leaves', () => {
    setMedia({ fine: true, reduced: false });
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0, pointerType: 'mouse' });
    fireEvent.pointerLeave(card);
    expect(card.style.transform).toBe('');
  });

  it('stays flat on a touch screen', () => {
    setMedia({ fine: false, reduced: false });
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0, pointerType: 'touch' });
    expect(card.style.transform).toBe('');
    expect(card.style.getPropertyValue('--glow-x')).toBe('');
  });

  // SPEC 45 guards the pointer read for the prerender; a browser without matchMedia still stays flat.
  it('stays flat where matchMedia does not exist', () => {
    window.matchMedia = undefined;
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0, pointerType: 'mouse' });
    expect(card.style.transform).toBe('');
  });

  it('stays flat with reduced motion', () => {
    setMedia({ fine: true, reduced: true });
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0, pointerType: 'mouse' });
    expect(card.style.transform).toBe('');
  });

  it('only animates transform and opacity', () => {
    setMedia({ fine: true, reduced: false });
    const card = renderCard();
    const transitions = card.className.split(/\s+/).filter((name) => name.startsWith('transition') || name.includes('transition-'));
    transitions.forEach((name) => expect(['transition-transform', 'motion-reduce:transition-none']).toContain(name));
  });
});
