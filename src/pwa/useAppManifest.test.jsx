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

  it('adds nothing when the address names no business', () => {
    tenant.slug = '';
    renderHook(() => useAppManifest());
    expect(links()).toHaveLength(0);
  });
});
