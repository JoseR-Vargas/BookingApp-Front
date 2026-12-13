import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../test/mockHttp.js';
import SaasSite from './SaasSite.jsx';

const renderSite = () => {
  installMockHttp(vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ plans: [] }) })));
  return render(<MemoryRouter><SaasSite /></MemoryRouter>);
};

afterEach(() => restoreHttp());

describe('SaasSite (SPEC 38): hero typography', () => {
  it('sets the headline with the landing size token', () => {
    renderSite();
    const title = screen.getByRole('heading', { level: 1, name: 'Tus clientes reservan solos. Vos atendés.' });
    expect(title).toHaveClass('text-landing');
  });

  it('sets the times of the demo with tabular numbers', () => {
    renderSite();
    within(screen.getByRole('group', { name: 'Horario' })).getAllByRole('button')
      .forEach((slot) => expect(slot).toHaveClass('tabular-nums'));
  });
});

describe('SaasSite (SPEC 38): sticky header', () => {
  const nav = () => screen.getByRole('navigation', { name: 'Principal' });

  it('stays at the top while scrolling', () => {
    renderSite();
    expect(screen.getByRole('banner')).toHaveClass('sticky', 'top-0');
  });

  it('links to each section, to the login and to the sign-up', () => {
    renderSite();
    expect(within(nav()).getByRole('link', { name: 'Cómo funciona' })).toHaveAttribute('href', '#demo');
    expect(within(nav()).getByRole('link', { name: 'Planes' })).toHaveAttribute('href', '#planes');
    expect(within(nav()).getByRole('link', { name: 'Preguntas' })).toHaveAttribute('href', '#preguntas');
    expect(within(nav()).getByRole('link', { name: 'Ingresar' })).toHaveAttribute('href', '/login');
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Probar 21 días gratis' })).toHaveAttribute('href', '/empezar');
  });

  it('every anchor lands on a section that clears the header', () => {
    const { container } = renderSite();
    ['demo', 'planes', 'preguntas'].forEach((id) => {
      const target = container.querySelector(`#${id}`);
      expect(target).not.toBeNull();
      expect(target).toHaveClass('scroll-mt-24');
    });
  });

  it('on a phone the links live in a menu that opens and closes', async () => {
    const user = userEvent.setup();
    renderSite();
    const toggle = screen.getByRole('button', { name: 'Menú' });
    const list = document.getElementById(toggle.getAttribute('aria-controls'));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(list).toHaveClass('hidden');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(list).not.toHaveClass('hidden');

    await user.click(within(list).getByRole('link', { name: 'Planes' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('SaasSite (SPEC 38): frequent questions', () => {
  it('asks the five questions in order, each one opening its answer', async () => {
    const user = userEvent.setup();
    renderSite();
    const faq = screen.getByRole('region', { name: 'Preguntas frecuentes' });
    const questions = within(faq).getAllByText(/^¿/);
    expect(questions.map((item) => item.textContent)).toEqual([
      '¿Me cobran durante la prueba?',
      '¿Cómo cancelo?',
      '¿Mis clientes necesitan crear cuenta?',
      '¿Necesito instalar algo?',
      '¿Quién ve los datos de mis clientes?',
    ]);
    const first = questions[0].closest('details');
    expect(first).not.toHaveAttribute('open');
    await user.click(questions[0]);
    expect(first).toHaveAttribute('open');
    expect(first).toHaveTextContent('El primer cobro es el día 22.');
  });
});

describe('SaasSite (SPEC 38): footer', () => {
  it('links the landing to the terms and to the privacy policy', () => {
    renderSite();
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Términos' })).toHaveAttribute('href', '/terminos');
    expect(within(footer).getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '/privacidad');
  });
});

describe('SaasSite (SPEC 38): the trade picker drives the demo', () => {
  it('starts on Barbería', () => {
    renderSite();
    const picker = screen.getByRole('group', { name: 'Rubro' });
    expect(within(picker).getByRole('button', { name: 'Barbería' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Barbería Sur')).toBeInTheDocument();
  });

  it.each([
    ['Estética', 'Estudio Lumen', 'Limpieza facial · 60 min', '14:00'],
    ['Consultorio', 'Consultorio Norte', 'Consulta de nutrición · 45 min', '10:15'],
    ['Tatuajes', 'Tinta Viva', 'Sesión de tatuaje · 120 min', '20:00'],
  ])('%s changes the business, the service, the duration and the times', async (label, business, service, time) => {
    const user = userEvent.setup();
    renderSite();
    await user.click(screen.getByRole('button', { name: label }));
    expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(business)).toBeInTheDocument();
    expect(screen.getByText(service)).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Horario' })).getByRole('button', { name: time })).toBeInTheDocument();
    expect(screen.queryByText('Barbería Sur')).not.toBeInTheDocument();
  });

  it('changing the trade starts the demo over', async () => {
    const user = userEvent.setup();
    renderSite();
    await user.click(screen.getByRole('button', { name: 'Mar 3' }));
    await user.click(screen.getByRole('button', { name: '11:00' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
    expect(screen.getByRole('article', { name: 'Tu reserva está confirmada' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Estética' }));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mar 3' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Confirmar reserva' })).toBeDisabled();
  });
});

describe('SaasSite (SPEC 38): contact of the owner', () => {
  it('links the WhatsApp number of the owner in the footer, without naming WhatsApp', () => {
    renderSite();
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: '+59898115693' })).toHaveAttribute('href', 'https://wa.me/59898115693');
    expect(footer.textContent).not.toMatch(/whatsapp/i);
  });
});
