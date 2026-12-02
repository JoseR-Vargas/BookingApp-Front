import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import SaasSite from './SaasSite.jsx';

const renderSite = () => render(<MemoryRouter><SaasSite /></MemoryRouter>);
const withPrices = () => installMockHttp(vi.fn(async () => ({
  ok: true,
  status: 200,
  json: async () => ({ plans: [
    { id: 'gratis', price: null },
    { id: 'pro', price: { amount: 410, currency: 'UYU' } },
    { id: 'negocio', price: { amount: 1490, currency: 'UYU' } },
  ] }),
})));

afterEach(() => restoreHttp());

describe('SaasSite (spec 35): the 21 days are free and a card is asked for', () => {
  it('shows the two paid plans, each with its price after the 21 days free', async () => {
    withPrices();
    renderSite();
    expect(await screen.findByText('$ 410 UYU/mes')).toBeInTheDocument();
    expect(screen.getByText('$ 1.490 UYU/mes')).toBeInTheDocument();
    expect(screen.getAllByText('21 días gratis, después').length).toBe(2);
    // There is no free plan to stay in forever: only the trial.
    expect(screen.queryByRole('heading', { name: 'Gratis' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Prueba gratis' })).not.toBeInTheDocument();
  });

  it('shows the real limits of each plan', async () => {
    withPrices();
    renderSite();
    await screen.findByText('$ 410 UYU/mes');
    expect(screen.getByText('12 profesionales')).toBeInTheDocument();
    expect(screen.getByText('20 profesionales')).toBeInTheDocument();
    expect(screen.queryByText('50 reservas al mes')).not.toBeInTheDocument();
  });

  it('sends each plan to the sign-up with that plan chosen', async () => {
    withPrices();
    renderSite();
    await screen.findByText('$ 410 UYU/mes');
    const pro = screen.getByRole('link', { name: 'Probar Pro 21 días gratis' });
    const negocio = screen.getByRole('link', { name: 'Probar Negocio 21 días gratis' });
    expect(pro).toHaveAttribute('href', '/empezar?plan=pro');
    expect(negocio).toHaveAttribute('href', '/empezar?plan=negocio');
  });

  it('says plainly that a card is asked for and nothing is charged until day 22, and that it can be cancelled', async () => {
    withPrices();
    renderSite();
    await screen.findByText('$ 410 UYU/mes');
    const notice = screen.getByTestId('trial-terms');
    expect(notice).toHaveTextContent('Te pedimos una tarjeta para empezar');
    expect(notice).toHaveTextContent('No se cobra nada durante 21 días');
    expect(notice).toHaveTextContent('Cancela antes y no pagas');
    expect(screen.queryByText(/sin tarjeta/i)).not.toBeInTheDocument();
  });

  it('keeps the hero and the closing call to the trial', async () => {
    withPrices();
    renderSite();
    await screen.findByText('$ 410 UYU/mes');
    expect(screen.getAllByRole('link', { name: 'Probar 21 días gratis' }).length).toBeGreaterThanOrEqual(2);
    const planes = screen.getByRole('region', { name: 'Planes' });
    expect(within(planes).getAllByRole('link').length).toBe(2);
  });

  it('says the price is pending instead of leaving a hole when the prices cannot be read', async () => {
    installMockHttp(vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ message: 'x' }) })));
    renderSite();
    expect(await screen.findAllByText('Precio a confirmar')).toHaveLength(2);
    expect(screen.queryByText(/USD|UYU/)).not.toBeInTheDocument();
  });
});
