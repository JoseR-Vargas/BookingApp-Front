import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/brandingService.js', async (original) => ({ ...(await original()), getBranding: vi.fn() }));
vi.mock('../services/adminService.js', () => ({ saveHomeTexts: vi.fn() }));
vi.mock('../core/apiClient.js', () => ({ apiClient: { get: vi.fn().mockResolvedValue({}) } }));

import HomeTextsTab from '../components/admin/config/HomeTextsTab.jsx';
import Hero from '../components/home/Hero.jsx';
import { saveHomeTexts } from '../services/adminService.js';
import { getBranding } from '../services/brandingService.js';
import TenantLayout from '../tenancy/TenantLayout.jsx';
import { DEFAULT_COLORS } from '../theme/brandTheme.js';
import { BrandingProvider } from './brandingState.jsx';

const brand = (homeTexts) => ({ businessName: null, colors: DEFAULT_COLORS, logoUrl: null, homeTexts });
const visit = (path) => window.history.pushState({}, '', path);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => visit('/'));

describe('the texts of a business stay in it (SPEC 53)', () => {
  it('the cache of one is never shown in another, and is used again in its own', async () => {
    visit('/n/norte');
    getBranding.mockResolvedValue(brand({ heroTitle: 'TEXTO NORTE' }));
    const first = render(<BrandingProvider><Hero /></BrandingProvider>);
    await screen.findByText('TEXTO NORTE');
    first.unmount();

    getBranding.mockRejectedValue(new Error('down'));
    visit('/n/sur');
    const second = render(<BrandingProvider><Hero /></BrandingProvider>);
    expect(screen.queryByText('TEXTO NORTE')).toBeNull();
    await act(async () => {});
    expect(screen.queryByText('TEXTO NORTE')).toBeNull();
    second.unmount();

    visit('/n/norte');
    render(<BrandingProvider><Hero /></BrandingProvider>);
    expect(screen.getByText('TEXTO NORTE')).toBeInTheDocument();
    await act(async () => {});
  });

  it('entering a business without reloading loads its own brand', async () => {
    getBranding.mockResolvedValueOnce(brand({ heroTitle: 'TEXTO PRINCIPAL' }));
    getBranding.mockResolvedValueOnce(brand({ heroTitle: 'TEXTO NORTE' }));
    render(
      <MemoryRouter>
        <BrandingProvider>
          <Routes>
            <Route path="/" element={<><Hero /><Link to="/n/norte" onClick={() => visit('/n/norte')}>entrar</Link></>} />
            <Route path="/n/:slug" element={<TenantLayout />}><Route index element={<Hero />} /></Route>
          </Routes>
        </BrandingProvider>
      </MemoryRouter>,
    );
    await screen.findByText('TEXTO PRINCIPAL');

    await userEvent.setup().click(screen.getByRole('link', { name: 'entrar' }));
    expect(await screen.findByText('TEXTO NORTE')).toBeInTheDocument();
    expect(screen.queryByText('TEXTO PRINCIPAL')).toBeNull();
    expect(getBranding).toHaveBeenCalledTimes(2);
  });
});

describe('the "Portada" tab never saves over texts it did not load (SPEC 53)', () => {
  it('has no form while loading or after a failure, and "Reintentar" brings it', async () => {
    getBranding.mockRejectedValueOnce(new Error('down'));
    render(<BrandingProvider><HomeTextsTab /></BrandingProvider>);
    expect(screen.getByText('Cargando la portada...')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();

    expect(await screen.findByText('No pudimos cargar los textos de tu portada.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull();

    getBranding.mockResolvedValueOnce(brand({ heroEyebrow: 'Turnos', heroTitle: 'Canchas' }));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    saveHomeTexts.mockResolvedValue(brand({}));
    await user.type(await screen.findByLabelText('Etiqueta'), '!');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(saveHomeTexts).toHaveBeenCalledWith({ heroEyebrow: 'Turnos!', heroTitle: 'Canchas', cards: [{}, {}, {}] });
  });
});
