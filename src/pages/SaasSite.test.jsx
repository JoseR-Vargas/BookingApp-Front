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
    expect(screen.getByText('21 días gratis', { selector: 'p' })).toBeInTheDocument();
  });

  describe('when the prices cannot be read', () => {
    beforeEach(() => {
      installMockHttp(vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ message: 'x' }) })));
    });

    it('still lists the plans, with no invented price', async () => {
      renderSite();
      expect(await screen.findByRole('heading', { name: 'Pro' })).toBeInTheDocument();
      expect(screen.queryByText(/USD|UYU/)).not.toBeInTheDocument();
      expect(screen.getAllByText('Precio a confirmar')).toHaveLength(2);
    });
  });
});

describe('SaasSite calls to action (spec 31)', () => {
  it('says "gratis" only on the free plan; the paid plans say what the owner does', async () => {
    installMockHttp(vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ plans: [] }) })));
    renderSite();
    expect(await screen.findByRole('link', { name: 'Empezar prueba gratis' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Empezar prueba gratis' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Elegir Pro' })).toHaveAttribute('href', '/empezar');
    expect(screen.getByRole('link', { name: 'Elegir Negocio' })).toHaveAttribute('href', '/empezar');
  });
});

describe('SaasSite explains the trial (spec 32)', () => {
  it('says the trial lasts 21 days and that the business pauses until a plan is chosen', async () => {
    installMockHttp(vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ plans: [] }) })));
    renderSite();
    expect(await screen.findByText(/Probás 21 días gratis\. Cuando termina la prueba, elegís un plan de pago/)).toBeInTheDocument();
    expect(screen.getByText(/Al terminar los 21 días, tu negocio se pausa hasta que elijas un plan/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Probar 21 días gratis' }).length).toBeGreaterThan(0);
  });
});

describe('SaasSite trial card (spec 33)', () => {
  it('gives the trial the benefits of Pro, and shows the price of both paid plans', async () => {
    installMockHttp(vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ plans: [
        { id: 'gratis', price: null },
        { id: 'pro', price: { amount: 410, currency: 'UYU' } },
        { id: 'negocio', price: { amount: 610, currency: 'UYU' } },
      ] }),
    })));
    renderSite();
    expect(await screen.findByText('$ 410 UYU/mes')).toBeInTheDocument();
    expect(screen.getByText('$ 610 UYU/mes')).toBeInTheDocument();
    // Trial and Pro show the same limits: 12 professionals, 2 locals, 500 bookings, public page, reminders.
    expect(screen.getAllByText('12 profesionales')).toHaveLength(2);
    expect(screen.getAllByText('500 reservas al mes')).toHaveLength(2);
    expect(screen.getByText('Los mismos beneficios del plan Pro, por 21 días.')).toBeInTheDocument();
    expect(screen.queryByText('50 reservas al mes')).not.toBeInTheDocument();
    expect(screen.queryByText('1 profesional')).not.toBeInTheDocument();
  });

  it('says the price is not available instead of leaving a hole when the prices cannot be read', async () => {
    installMockHttp(vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ message: 'x' }) })));
    renderSite();
    expect(await screen.findAllByText('Precio a confirmar')).toHaveLength(2);
  });
});
