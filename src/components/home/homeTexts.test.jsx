import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandingContext } from '../../state/brandingState.jsx';
import { DEFAULT_COLORS } from '../../theme/brandTheme.js';
import Footer from './Footer.jsx';
import Hero from './Hero.jsx';
import ServicesSection from './ServicesSection.jsx';
import { HOME_DEFAULTS, resolveHomeTexts } from './homeDefaults.js';

const renderHome = (branding) =>
  render(
    <BrandingContext.Provider value={{ businessName: null, colors: DEFAULT_COLORS, logoUrl: null, ...branding }}>
      <Hero onReserve={() => {}} />
      <ServicesSection onReserve={() => {}} />
      <Footer />
    </BrandingContext.Provider>,
  );

describe('texts of the home (SPEC 53)', () => {
  it('without saved texts shows the originals', () => {
    const { container } = renderHome({});
    const { cards, ...texts } = HOME_DEFAULTS;
    const page = container.textContent.replace(/\s+/g, ' ');
    // The subtitle breaks the line after its first sentence instead of using a space.
    const flat = (value) => value.replace('sencilla. ', 'sencilla.');
    [...Object.values(texts), ...cards.flatMap((card) => [card.title, card.text])]
      .forEach((value) => expect(page).toContain(flat(value)));
  });

  it('shows what the admin wrote, and the default for the rest', () => {
    renderHome({
      businessName: 'Club Norte',
      homeTexts: {
        heroTitle: 'Canchas de pádel',
        reserveButton: 'Reservar cancha',
        cards: [{}, { title: 'Techada' }, {}],
        footerTagline: 'Nos vemos en la cancha',
      },
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Canchas de pádel$/);
    expect(screen.getByRole('button', { name: 'Reservar cancha' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual(['Consultoría', 'Techada', 'Premium']);
    expect(screen.getByText(HOME_DEFAULTS.cards[1].text)).toBeInTheDocument();
    expect(screen.getByText('Nos vemos en la cancha')).toBeInTheDocument();
  });

  it('shows markup as text', () => {
    const { container } = renderHome({ homeTexts: { heroSubtitle: '<script>alert(1)</script>' } });
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });

  it('the title is the saved one, then the business name, then the default', () => {
    expect(resolveHomeTexts({ businessName: 'Norte', homeTexts: { heroTitle: 'Otro' } }).heroTitle).toBe('Otro');
    expect(resolveHomeTexts({ businessName: 'Norte' }).heroTitle).toBe('Norte');
    expect(resolveHomeTexts().heroTitle).toBe(HOME_DEFAULTS.heroTitle);
  });
});
