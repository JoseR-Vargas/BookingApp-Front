import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PlansTable from './PlansTable.jsx';
import { PLANS } from '../../billing/plans.js';

const PAID = PLANS.filter((plan) => plan.id !== 'gratis');
const PRICES = { pro: '$ 410 UYU/mes', negocio: '$ 1.490 UYU/mes' };
const renderTable = () => render(<PlansTable plans={PAID} priceOf={(id) => PRICES[id]} trialDays={21} />);

describe('PlansTable (SPEC 39)', () => {
  it('is a table with one column per plan', () => {
    renderTable();
    const table = screen.getByRole('table', { name: 'Comparación de planes' });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => within(header).queryByRole('heading')?.textContent).filter(Boolean)).toEqual(['Pro', 'Negocio']);
  });

  it('compares price, professionals, locations, bookings, public page and reminders', () => {
    renderTable();
    const table = screen.getByRole('table', { name: 'Comparación de planes' });
    const rows = within(table).getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(rows).toEqual(['Profesionales', 'Locales', 'Reservas al mes', 'Página pública', 'Recordatorios']);
    expect(within(table).getByText('$ 410 UYU/mes')).toBeInTheDocument();
    expect(within(table).getByText('$ 1.490 UYU/mes')).toBeInTheDocument();
    expect(within(table).getAllByText('21 días gratis, después')).toHaveLength(2);
    expect(within(table).getByText('12 profesionales')).toBeInTheDocument();
    expect(within(table).getByText('2 locales')).toBeInTheDocument();
    expect(within(table).getByText('500 reservas al mes')).toBeInTheDocument();
    expect(within(table).getByText('2000 reservas al mes')).toBeInTheDocument();
  });

  it('says "Incluido" or "No incluido" for every yes/no cell', () => {
    const plans = [
      PAID[0],
      { ...PAID[1], limits: { ...PAID[1].limits, publicPage: false } },
    ];
    render(<PlansTable plans={plans} priceOf={() => null} trialDays={21} />);
    const publicPage = screen.getByRole('rowheader', { name: 'Página pública' }).closest('tr');
    const cells = within(publicPage).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(['Incluido', 'No incluido']);
  });

  it('puts the trial button of each plan under its column, with the same link and label', () => {
    renderTable();
    const pro = screen.getByRole('link', { name: 'Probar Pro 21 días gratis' });
    const negocio = screen.getByRole('link', { name: 'Probar Negocio 21 días gratis' });
    expect(pro).toHaveAttribute('href', '/empezar?plan=pro');
    expect(negocio).toHaveAttribute('href', '/empezar?plan=negocio');
    expect(pro).toHaveTextContent('Probar 21 días gratis');
  });

  it('keeps the Pro column on the brand blue, highlighted as the most chosen', () => {
    renderTable();
    const pro = screen.getByRole('heading', { name: 'Pro' }).closest('div');
    expect(pro).toHaveClass('bg-(--landing-feature)');
    expect(within(pro).getByText('El más elegido')).toBeInTheDocument();
  });

  it('fits a 375 px phone: a fixed layout that never scrolls sideways', () => {
    renderTable();
    const table = screen.getByRole('table', { name: 'Comparación de planes' });
    expect(table).toHaveClass('w-full', 'table-fixed');
    expect(table.closest('.overflow-x-auto')).toBeNull();
  });
});
