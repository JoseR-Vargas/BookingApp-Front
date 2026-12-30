import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const tenant = vi.hoisted(() => ({ slug: 'sur' }));
vi.mock('../tenancy/tenant-resolver.js', () => ({ currentTenantSlug: () => tenant.slug }));

import { useAppManifest } from './useAppManifest.js';

const links = () => [...document.head.querySelectorAll('link[rel="manifest"]')];

beforeEach(() => { tenant.slug = 'sur'; });
afterEach(() => links().forEach((link) => link.remove()));

describe('useAppManifest (spec 37)', () => {
  it('points the page at the manifest of the business that is open', () => {
    renderHook(() => useAppManifest());
    expect(links()).toHaveLength(1);
    expect(links()[0].getAttribute('href')).toBe('/api/manifest?tenant=sur');
  });

  it('takes the business out of the address safely', () => {
    tenant.slug = 'a b';
    renderHook(() => useAppManifest());
    expect(links()[0].getAttribute('href')).toBe('/api/manifest?tenant=a%20b');
  });

  it('reuses the link when it already exists, never adding a second one', () => {
    renderHook(() => useAppManifest());
    renderHook(() => useAppManifest());
    expect(links()).toHaveLength(1);
  });

  it('takes it away when the panel closes, so no other page is installable', () => {
    const { unmount } = renderHook(() => useAppManifest());
    unmount();
    expect(links()).toHaveLength(0);
  });

  it('points the public pages at the manifest of the client app (spec 50)', () => {
    renderHook(() => useAppManifest('client'));
    expect(links()).toHaveLength(1);
    expect(links()[0].getAttribute('href')).toBe('/api/manifest?tenant=sur&app=client');
  });

  it('keeps the panel on its manifest when it is asked for by name (spec 50)', () => {
    renderHook(() => useAppManifest('panel'));
    expect(links()[0].getAttribute('href')).toBe('/api/manifest?tenant=sur');
  });

  it('never leaves two manifests when a page of the panel and a public page meet (spec 50)', () => {
    const panel = renderHook(() => useAppManifest('panel'));
    renderHook(() => useAppManifest('client'));
    expect(links()).toHaveLength(1);
    panel.unmount();
    expect(links().length).toBeLessThanOrEqual(1);
  });

  it('adds nothing when the address names no business', () => {
    tenant.slug = '';
    renderHook(() => useAppManifest());
    expect(links()).toHaveLength(0);
  });
});
