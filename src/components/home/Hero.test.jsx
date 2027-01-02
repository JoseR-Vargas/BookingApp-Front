import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandingContext } from '../../state/brandingState.jsx';
import { DEFAULT_COLORS } from '../../theme/brandTheme.js';
import Hero from './Hero.jsx';

const renderHero = (businessName) =>
  render(
    <BrandingContext.Provider value={{ businessName, colors: DEFAULT_COLORS, logoUrl: null }}>
      <Hero onReserve={() => {}} />
    </BrandingContext.Provider>,
  );

describe('Hero title', () => {
  it('shows the business name when the admin set one', () => {
    renderHero('Barbería Don Pepe');
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent(/^Barbería Don Pepe$/);
    expect(title).not.toHaveTextContent(/prioridad/i);
  });

  it('keeps "Tu tiempo, nuestra prioridad" without a business name', () => {
    renderHero(null);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Tu tiempo,\s*nuestra\s*prioridad/);
  });
});

describe('Hero photo (SPEC 61)', () => {
  const heroImage = { url: '/api/branding/hero-image?v=7', focus: { x: 20, y: 80 }, intensity: 'medium' };
  const renderPhoto = (changes) =>
    render(
      <BrandingContext.Provider value={{ businessName: null, colors: DEFAULT_COLORS, logoUrl: null, ...changes }}>
        <Hero onReserve={() => {}} />
      </BrandingContext.Provider>,
    );

  it('without a photo the header has no image and keeps its accents', () => {
    const { container } = renderPhoto({ heroImage: null });
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Reservas Online')).toHaveClass('text-accent');
    expect(screen.getByText('prioridad')).toHaveClass('text-accent');
  });

  it('shows the photo, decorative, with its focus, once it loads', () => {
    const { container } = renderPhoto({ heroImage });
    const photo = container.querySelector('img');
    expect(photo).toHaveAttribute('alt', '');
    expect(photo.src).toContain('/api/branding/hero-image?v=7');
    expect(photo).toHaveStyle({ objectPosition: '20% 80%', opacity: '0' });
    fireEvent.load(photo);
    expect(photo).toHaveStyle({ opacity: '0.25' });
  });

  it('with a photo the texts use the text color, and a failed photo leaves the header usable', () => {
    const { container } = renderPhoto({ heroImage });
    fireEvent.error(container.querySelector('img'));
    expect(container.querySelector('img')).toHaveStyle({ opacity: '0' });
    expect(screen.getByText('Reservas Online')).toHaveClass('text-text-primary');
    expect(screen.getByRole('heading', { level: 1 }).querySelector('.text-accent')).toBeNull();
    expect(screen.getByText(/Reserva tu cita de forma/)).toHaveClass('text-text-primary');
    expect(screen.getByRole('button', { name: 'Reservar Cita' })).toBeEnabled();
  });
});
