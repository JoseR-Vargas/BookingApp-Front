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
    const title = screen.getByRole('heading', { level: 1, name: 'Reservas de citas online para tu negocio' });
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

  it('links to each section and to the sign-up', () => {
    renderSite();
    // SPEC 39: "Cómo funciona" now has its own section (it pointed at the demo until then).
    expect(within(nav()).getByRole('link', { name: 'Cómo funciona' })).toHaveAttribute('href', '#como-funciona');
    expect(within(nav()).getByRole('link', { name: 'Planes' })).toHaveAttribute('href', '#planes');
    expect(within(nav()).getByRole('link', { name: 'Preguntas' })).toHaveAttribute('href', '#preguntas');
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Probar 21 días gratis' })).toHaveAttribute('href', '/empezar');
  });

  // SPEC 44: /login without a business opens the default business, so the landing does not offer it.
  it('offers no login link, not even with the phone menu open', async () => {
    const user = userEvent.setup();
    renderSite();
    const banner = screen.getByRole('banner');
    expect(within(banner).queryByRole('link', { name: 'Ingresar' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menú' }));
    expect(within(banner).queryByRole('link', { name: 'Ingresar' })).not.toBeInTheDocument();
    within(banner).getAllByRole('link').forEach((link) => expect(link).not.toHaveAttribute('href', '/login'));
  });

  it('every anchor lands on a section that clears the header', () => {
    const { container } = renderSite();
    ['demo', 'como-funciona', 'planes', 'preguntas'].forEach((id) => {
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
    expect(first).toHaveTextContent('No. 21 días gratis, sin tarjeta. Al terminar eliges un plan para seguir.');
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

describe('SaasSite (SPEC 49): contact of the owner', () => {
  it('links only the email of the owner in the footer, with no phone number', () => {
    renderSite();
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'jrvn.dev@gmail.com' })).toHaveAttribute('href', 'mailto:jrvn.dev@gmail.com');
    expect(footer.querySelector('a[href*="wa.me"]')).toBeNull();
    expect(footer.textContent).not.toMatch(/59898115693|whatsapp/i);
  });

  it('has no link to wa.me anywhere on the page', () => {
    const { container } = renderSite();
    expect(container.querySelector('a[href*="wa.me"]')).toBeNull();
  });
});

describe('SaasSite (SPEC 40): own palette', () => {
  it('wraps the landing in the paper scope and the header and the hero in the ink scope', () => {
    renderSite();
    expect(screen.getByRole('banner')).toHaveClass('landing-ink');
    expect(screen.getByRole('banner').closest('.landing')).not.toBeNull();
    const hero = screen.getByRole('heading', { level: 1 }).closest('.landing-ink');
    expect(hero).not.toBeNull();
    expect(hero).toContainElement(screen.getByRole('group', { name: 'Rubro' }));
  });

  it('keeps plans and questions on paper', () => {
    renderSite();
    expect(screen.getByRole('region', { name: 'Planes' }).closest('.landing-ink')).toBeNull();
    expect(screen.getByRole('region', { name: 'Preguntas frecuentes' }).closest('.landing-ink')).toBeNull();
  });
});

describe('SaasSite (SPEC 40): live board', () => {
  it('shows the live board right under the hero, on ink, before the plans', () => {
    const { container } = renderSite();
    const board = screen.getByRole('region', { name: 'Ejemplo en vivo' });
    expect(board.closest('.landing-ink')).not.toBeNull();
    const order = [...container.querySelectorAll('h1, section[aria-labelledby="live-board-title"], #planes')];
    expect(order.map((node) => node.tagName === 'H1' ? 'hero' : node.id || 'board')).toEqual(['hero', 'board', 'planes']);
  });
});

describe('SaasSite (SPEC 40): the demo booking lands on the board', () => {
  const boardRows = (container) => [...container.querySelectorAll('[data-board-row]')];

  const confirmDemo = async (user) => {
    await user.click(screen.getByRole('button', { name: 'Estética' }));
    await user.click(screen.getByRole('button', { name: 'Mar 3' }));
    await user.click(screen.getByRole('button', { name: '11:00' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));
  };

  it('puts the confirmed booking first on the board, highlighted', async () => {
    const user = userEvent.setup();
    const { container } = renderSite();
    await confirmDemo(user);
    const [first] = boardRows(container);
    const text = first.textContent.replace(/\s+/g, ' ');
    expect(first).toHaveAttribute('data-pinned', 'true');
    expect(text).toContain('LIMPIEZA FACIAL');
    expect(text).toContain('ESTUDIO LUMEN');
    expect(first.textContent.replace(/\s/g, '')).toContain('11:00');
    expect(boardRows(container)).toHaveLength(5);
  });

  it('"Probar otra vez" takes it off the board', async () => {
    const user = userEvent.setup();
    const { container } = renderSite();
    await confirmDemo(user);
    await user.click(screen.getByRole('button', { name: 'Probar otra vez' }));
    expect(container.querySelector('[data-pinned]')).toBeNull();
  });

  it('changing the trade takes it off the board', async () => {
    const user = userEvent.setup();
    const { container } = renderSite();
    await confirmDemo(user);
    await user.click(screen.getByRole('button', { name: 'Tatuajes' }));
    expect(container.querySelector('[data-pinned]')).toBeNull();
  });
});

describe('SaasSite (SPEC 40): the demo card tilts', () => {
  it('wraps the demo in the tilt card', () => {
    renderSite();
    expect(screen.getByTestId('tilt-card')).toContainElement(screen.getByRole('button', { name: 'Confirmar reserva' }));
  });
});

describe('SaasSite (SPEC 40): product facts', () => {
  it('shows the facts on paper, between the live board and the plans', () => {
    const { container } = renderSite();
    const facts = screen.getByRole('region', { name: 'BookingApp en cifras' });
    expect(facts.closest('.landing-ink')).toBeNull();
    const order = [...container.querySelectorAll('section[aria-labelledby="live-board-title"], section[aria-label="BookingApp en cifras"], #planes')];
    expect(order.map((node) => node.id || node.getAttribute('aria-label') || 'board')).toEqual(['board', 'BookingApp en cifras', 'planes']);
  });
});

describe('SaasSite (SPEC 40): red buttons, blue blocks (owner, 2026-12-14)', () => {
  it('keeps the Pro plan card and the closing band on the brand blue, not on the button color', () => {
    renderSite();
    const pro = screen.getByRole('heading', { name: 'Pro' }).closest('div');
    expect(pro).toHaveClass('bg-(--landing-feature)');
    expect(pro).not.toHaveClass('bg-primary');
    const band = screen.getByRole('heading', { name: 'Tu primera reserva puede llegar hoy' }).parentElement;
    expect(band).toHaveClass('bg-(--landing-feature)');
    expect(band).not.toHaveClass('bg-primary');
  });
});

describe('SaasSite (SPEC 39): real screens, a day of agenda, the trial and the plans table', () => {
  it('shows "Cómo funciona" on paper, between the product facts and the plans', () => {
    const { container } = renderSite();
    const how = screen.getByRole('region', { name: 'Cómo funciona' });
    expect(how.closest('.landing-ink')).toBeNull();
    const order = [...container.querySelectorAll('section[aria-label="BookingApp en cifras"], #como-funciona, #planes')];
    expect(order.map((node) => node.id || 'facts')).toEqual(['facts', 'como-funciona', 'planes']);
  });

  it('replaces "Qué incluye" with "Un día en tu agenda"', () => {
    renderSite();
    expect(screen.queryByRole('region', { name: 'Qué incluye' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Un día en tu agenda' })).toBeInTheDocument();
  });

  it('shows the trial as day 1, day 21 and day 22, and the plans as a table', () => {
    renderSite();
    const terms = screen.getByTestId('trial-terms');
    ['Día 1', 'Día 21', 'Día 22'].forEach((day) => expect(within(terms).getByText(day)).toBeInTheDocument());
    const planes = screen.getByRole('region', { name: 'Planes' });
    expect(within(planes).getByRole('table', { name: 'Comparación de planes' })).toBeInTheDocument();
  });

  it('never says WhatsApp anywhere on the page', () => {
    const { container } = renderSite();
    expect(container.textContent).not.toMatch(/whatsapp/i);
  });

  it('serves every screenshot as WebP with 1x/2x, fixed size, lazy and a description', () => {
    renderSite();
    const how = screen.getByRole('region', { name: 'Cómo funciona' });
    within(how).getAllByRole('img').forEach((image) => {
      expect(image.getAttribute('src')).toMatch(/\.webp$/);
      expect(image.getAttribute('srcset')).toMatch(/\.webp 1x, .+@2x\.webp 2x$/);
      expect(image).toHaveAttribute('width');
      expect(image).toHaveAttribute('height');
      expect(image).toHaveAttribute('loading', 'lazy');
      expect(image.getAttribute('alt')).not.toBe('');
    });
  });
});

describe('SaasSite (SPEC 45): the searched phrase above the headline', () => {
  it('shows the line right above the h1 (the h1 changed in SPEC 49)', () => {
    renderSite();
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent(/^Reservas de citas online para tu negocio$/);
    const line = screen.getByText('Sistema de reservas y agenda de turnos online');
    expect(line.tagName).toBe('P');
    expect(line.nextElementSibling).toBe(title);
  });
});

describe('SaasSite (SPEC 49): what the page is, at first sight', () => {
  it('says what the clients do and where the booking goes, with the trial terms', () => {
    renderSite();
    expect(screen.getByText(/^Tus clientes eligen el servicio, el día y la hora desde tu página, y el turno queda en tu agenda\. Probalo 21 días gratis, sin tarjeta\. Al terminar eliges un plan para seguir\.$/)).toBeInTheDocument();
  });

  it('labels the demo as an example of how a client books', () => {
    renderSite();
    const demo = screen.getByRole('region', { name: 'Así reserva un cliente tuyo' });
    expect(within(demo).getByText('Probalo: elegí un rubro, un día y un horario.')).toBeInTheDocument();
    expect(within(demo).getByRole('button', { name: 'Barbería' })).toBeInTheDocument();
    expect(within(demo).getByRole('button', { name: 'Confirmar reserva' })).toBeInTheDocument();
  });

  it('puts the demo before the buttons in the document, so the phone shows it first', () => {
    renderSite();
    const demo = screen.getByRole('region', { name: 'Así reserva un cliente tuyo' });
    const hero = demo.closest('section');
    const trial = within(hero).getByRole('link', { name: 'Probar 21 días gratis' });
    expect(demo.compareDocumentPosition(trial) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
