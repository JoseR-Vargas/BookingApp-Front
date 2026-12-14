import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import LandingFooter from '../components/landing/LandingFooter.jsx';
import App from '../App.jsx';

const renderAt = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

describe('Legal pages (SPEC 38)', () => {
  it.each([
    ['/terminos', 'Términos y condiciones'],
    ['/privacidad', 'Política de privacidad'],
  ])('%s loads with the draft notice, the landing header and the footer', (path, title) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Borrador pendiente de revisión legal');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    // SPEC 40: paper page with the ink header.
    expect(screen.getByRole('main').closest('.landing')).not.toBeNull();
    expect(screen.getByRole('banner')).toHaveClass('landing-ink');
  });
});

describe('LandingFooter (SPEC 38)', () => {
  const renderFooter = (contact) => render(<MemoryRouter><LandingFooter contact={contact} /></MemoryRouter>);

  it('links to the terms and to the privacy policy and shows the year', () => {
    renderFooter({ email: null, whatsapp: null });
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Términos' })).toHaveAttribute('href', '/terminos');
    expect(within(footer).getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '/privacidad');
    expect(footer).toHaveTextContent(String(new Date().getFullYear()));
  });

  it('hides the contact that is still pending instead of showing a broken link', () => {
    renderFooter({ email: null, whatsapp: null });
    const footer = screen.getByRole('contentinfo');
    expect(footer.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(footer.querySelector('a[href*="wa.me"]')).toBeNull();
  });

  it('shows the email and the wa.me link once the owner gives them', () => {
    renderFooter({ email: 'hola@bookingapp.lat', whatsapp: '59899111222' });
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'hola@bookingapp.lat' })).toHaveAttribute('href', 'mailto:hola@bookingapp.lat');
    // The visible text is the number: the landing never names WhatsApp (SPEC 39).
    expect(within(footer).getByRole('link', { name: '+59899111222' })).toHaveAttribute('href', 'https://wa.me/59899111222');
    expect(footer.textContent).not.toMatch(/whatsapp/i);
  });
});
