import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import SaasSite from './SaasSite.jsx';

const renderSite = () => render(<MemoryRouter><SaasSite /></MemoryRouter>);

afterEach(() => restoreHttp());

describe('SaasSite prices (spec 29)', () => {
  it('shows what the backend charges for each paid plan, and "Gratis" for the free one', async () => {
    installMockHttp(vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ plans: [
        { id: 'gratis', price: null },
        { id: 'pro', price: { amount: 390, currency: 'UYU' } },
        { id: 'negocio', price: { amount: 1490, currency: 'UYU' } },
      ] }),
    })));
    renderSite();
    expect(await screen.findByText('$ 390 UYU/mes')).toBeInTheDocument();
    expect(screen.getByText('$ 1.490 UYU/mes')).toBeInTheDocument();
    expect(screen.getByText('$ 0/mes')).toBeInTheDocument();
  });

  describe('when the prices cannot be read', () => {
    beforeEach(() => {
      installMockHttp(vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ message: 'x' }) })));
    });

    it('still lists the plans, with no invented price', async () => {
      renderSite();
      expect(await screen.findByRole('heading', { name: 'Pro' })).toBeInTheDocument();
      expect(screen.queryByText(/USD|UYU/)).not.toBeInTheDocument();
    });
  });
});

describe('SaasSite calls to action (spec 31)', () => {
  it('says "gratis" only on the free plan; the paid plans say what the owner does', async () => {
    installMockHttp(vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ plans: [] }) })));
    renderSite();
    expect(await screen.findByRole('link', { name: 'Empezar gratis' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Empezar gratis' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Elegir Pro' })).toHaveAttribute('href', '/empezar');
    expect(screen.getByRole('link', { name: 'Elegir Negocio' })).toHaveAttribute('href', '/empezar');
  });
});
