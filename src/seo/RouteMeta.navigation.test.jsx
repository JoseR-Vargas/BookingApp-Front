// SPEC 45, verifier probes: client navigation must not leave the head of the previous page behind.
import { act, render } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import RouteMeta from './RouteMeta.jsx';
import usePageMeta from './usePageMeta.js';
import { businessMeta } from './business-meta.js';

let navigate;
const Navigator = () => {
  navigate = useNavigate();
  return null;
};
const Business = () => {
  usePageMeta(businessMeta({ name: 'B', slug: 'foo', services: [{ name: 'Corte' }] }));
  return null;
};

const head = () => ({
  title: document.title,
  robots: document.head.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null,
  canonical: document.head.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
  description: document.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? null,
  ld: document.head.querySelectorAll('script[data-page-ld]').length,
});

const renderAt = (start) => render(
  <MemoryRouter initialEntries={[start]}>
    <Navigator />
    <RouteMeta />
    <Routes>
      <Route path="/" element={null} />
      <Route path="/login" element={null} />
      <Route path="/n/:slug" element={<Outlet />}>
        <Route index element={<Business />} />
        <Route path="admin" element={null} />
      </Route>
    </Routes>
  </MemoryRouter>,
);

describe('RouteMeta on client navigation (SPEC 45)', () => {
  it('leaving the prerendered landing for /login drops its canonical, description and JSON-LD', () => {
    document.head.innerHTML = '<title>L</title><meta name="description" content="landing"><meta name="robots" content="index, follow">'
      + '<link rel="canonical" href="https://www.bookingapp.lat/"><script type="application/ld+json" data-page-ld>[]</script>';
    renderAt('/');
    act(() => navigate('/login'));
    expect(head()).toEqual({ title: 'BookingApp', robots: 'noindex', canonical: null, description: null, ld: 0 });
  });

  it('going back to the landing restores its prerendered head', () => {
    document.head.innerHTML = '<title>L</title><link rel="canonical" href="https://www.bookingapp.lat/">';
    renderAt('/login');
    expect(head().canonical).toBeNull();
    act(() => navigate('/'));
    expect(head()).toMatchObject({ robots: 'index, follow', canonical: 'https://www.bookingapp.lat/' });
  });

  it('/n/foo -> /n/foo/admin ends noindex with no canonical and no JSON-LD', () => {
    document.head.innerHTML = '<title>BookingApp — Reservas online</title>';
    renderAt('/n/foo');
    act(() => navigate('/n/foo/admin'));
    expect(head()).toEqual({ title: 'BookingApp', robots: 'noindex', canonical: null, description: null, ld: 0 });
  });
});
