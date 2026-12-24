import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import RouteMeta from './RouteMeta.jsx';
import { SITE_URL } from './site-url.js';

const content = (selector) => document.head.querySelector(selector)?.getAttribute('content') ?? null;

afterEach(() => {
  document.head.innerHTML = '';
  document.title = '';
});

const renderAt = (path) => render(<MemoryRouter initialEntries={[path]}><RouteMeta /></MemoryRouter>);

describe('RouteMeta (SPEC 45)', () => {
  it('applies the meta of the landing at /', () => {
    renderAt('/');

    expect(document.title).toBe('Sistema de reservas y agenda de turnos online | BookingApp');
    expect(content('meta[name="robots"]')).toBe('index, follow');
    expect(document.head.querySelector('link[rel="canonical"]').getAttribute('href')).toBe(`${SITE_URL}/`);
    expect(content('meta[property="og:image"]')).toBe(`${SITE_URL}/og/landing-hero.png`);
  });

  it('marks a panel route noindex', () => {
    renderAt('/login');

    expect(document.title).toBe('BookingApp');
    expect(content('meta[name="robots"]')).toBe('noindex');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });
});
