import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import usePageMeta from './usePageMeta.js';

const head = () => document.head;
const content = (selector) => head().querySelector(selector)?.getAttribute('content') ?? null;
const canonical = () => head().querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;
const ld = () => head().querySelector('script[type="application/ld+json"][data-page-ld]');

const FULL = {
  title: 'Página | BookingApp',
  description: 'Una descripción.',
  canonical: 'https://bookingapp.lat/pagina',
  robots: 'index, follow',
  image: 'https://bookingapp.lat/og/landing-hero.png',
  jsonLd: { '@type': 'Thing', name: 'X' },
};

afterEach(() => {
  head().innerHTML = '';
});

describe('usePageMeta (SPEC 45)', () => {
  it('creates every missing tag of the page', () => {
    renderHook(() => usePageMeta(FULL));

    expect(document.title).toBe('Página | BookingApp');
    expect(content('meta[name="description"]')).toBe('Una descripción.');
    expect(content('meta[name="robots"]')).toBe('index, follow');
    expect(canonical()).toBe('https://bookingapp.lat/pagina');
    expect(content('meta[property="og:title"]')).toBe('Página | BookingApp');
    expect(content('meta[property="og:description"]')).toBe('Una descripción.');
    expect(content('meta[property="og:url"]')).toBe('https://bookingapp.lat/pagina');
    expect(content('meta[property="og:image"]')).toBe('https://bookingapp.lat/og/landing-hero.png');
    expect(JSON.parse(ld().textContent)).toEqual({ '@type': 'Thing', name: 'X' });
  });

  it('updates the tags when the meta changes, without duplicating them', () => {
    const { rerender } = renderHook((meta) => usePageMeta(meta), { initialProps: FULL });

    rerender({ ...FULL, title: 'Otra | BookingApp', robots: 'noindex' });

    expect(document.title).toBe('Otra | BookingApp');
    expect(content('meta[name="robots"]')).toBe('noindex');
    expect(head().querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    expect(head().querySelectorAll('title')).toHaveLength(1);
  });

  it('removes on unmount every tag it created', () => {
    const { unmount } = renderHook(() => usePageMeta(FULL));

    unmount();

    expect(head().querySelector('meta[name="description"]')).toBeNull();
    expect(head().querySelector('meta[name="robots"]')).toBeNull();
    expect(head().querySelector('link[rel="canonical"]')).toBeNull();
    expect(head().querySelector('meta[property^="og:"]')).toBeNull();
    expect(ld()).toBeNull();
  });

  it('keeps on unmount the tags that already were there, with their previous value', () => {
    head().innerHTML = '<title>BookingApp — Reservas online</title>'
      + '<meta name="description" content="Neutral.">'
      + '<meta property="og:image" content="https://bookingapp.lat/og/landing-hero.png">';
    const { unmount } = renderHook(() => usePageMeta(FULL));
    expect(content('meta[name="description"]')).toBe('Una descripción.');

    unmount();

    expect(document.title).toBe('BookingApp — Reservas online');
    expect(content('meta[name="description"]')).toBe('Neutral.');
    expect(content('meta[property="og:image"]')).toBe('https://bookingapp.lat/og/landing-hero.png');
    expect(head().querySelector('meta[name="robots"]')).toBeNull();
  });

  it('leaves alone the tags whose value is not given', () => {
    head().innerHTML = '<title>Previa</title><meta name="robots" content="noindex">';

    renderHook(() => usePageMeta({ canonical: 'https://bookingapp.lat/n/sur' }));

    expect(document.title).toBe('Previa');
    expect(content('meta[name="robots"]')).toBe('noindex');
    expect(canonical()).toBe('https://bookingapp.lat/n/sur');
    expect(head().querySelector('meta[name="description"]')).toBeNull();
  });

  it('writes nothing while the meta is null', () => {
    renderHook(() => usePageMeta(null));

    expect(head().children).toHaveLength(0);
  });
});
