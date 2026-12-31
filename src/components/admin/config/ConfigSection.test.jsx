import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_CATALOG } from '../../../test/catalogFixture.js';

vi.mock('../../../services/adminService.js', () => ({
  getAdminCatalog: vi.fn(),
  createProfessional: vi.fn(),
  updateProfessional: vi.fn(),
  deleteProfessional: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
  saveSchedule: vi.fn(),
  saveBranding: vi.fn(),
  uploadLogo: vi.fn(),
  deleteLogo: vi.fn(),
}));
vi.mock('../../../ui/toast.js', () => ({
  toast: { show: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import { getAdminCatalog } from '../../../services/adminService.js';
import ConfigSection from './ConfigSection.jsx';

beforeEach(() => {
  vi.clearAllMocks();
  getAdminCatalog.mockResolvedValue(ADMIN_CATALOG);
});

describe('ConfigSection', () => {
  it('loads the admin catalog and shows the professionals tab first', async () => {
    render(<ConfigSection />);

    expect(await screen.findByText('Alex García')).toBeInTheDocument();
    expect(getAdminCatalog).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('config-tab-professionals')).toHaveAttribute('aria-selected', 'true');
  });

  it('exposes accessible tabs: tablist, tab, tabpanel and aria-selected', async () => {
    const user = userEvent.setup();
    render(<ConfigSection />);
    await screen.findByText('Alex García');

    const tablist = screen.getByRole('tablist');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Profesionales', 'Servicios', 'Locales', 'Horarios', 'Marca', 'Portada', 'Usuarios', 'Plan', 'Recordatorios', 'Compartir']);
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false', 'false', 'false', 'false', 'false']);

    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', tabs[0].id);
    expect(tabs[0]).toHaveAttribute('aria-controls', panel.id);

    await user.click(screen.getByTestId('config-tab-services'));
    expect(screen.getByTestId('config-tab-services')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('config-tab-professionals')).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', screen.getByTestId('config-tab-services').id);
    expect(screen.getByText('Servicio Premium')).toBeInTheDocument();

    await user.click(screen.getByTestId('config-tab-schedule'));
    expect(screen.getByTestId('schedule-save')).toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<ConfigSection />);
    await screen.findByText('Alex García');

    screen.getByTestId('config-tab-professionals').focus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByTestId('config-tab-services')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('config-tab-services')).toHaveFocus();
  });

  it('opens the "Compartir" tab, reachable with ArrowLeft from the first tab (wraps around)', async () => {
    const user = userEvent.setup();
    render(<ConfigSection />);
    await screen.findByText('Alex García');

    screen.getByTestId('config-tab-professionals').focus();
    await user.keyboard('{ArrowLeft}');

    expect(screen.getByTestId('config-tab-share')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Publicar la página de turnos')).toBeInTheDocument();
  });

  it('opens "Locales" with the default location when the catalog has none (single-location business)', async () => {
    const user = userEvent.setup();
    render(<ConfigSection />);
    await screen.findByText('Alex García');

    await user.click(screen.getByTestId('config-tab-locations'));

    expect(screen.getByTestId('location-row-principal')).toHaveTextContent('Principal');
  });

  it('shows the locations the admin catalog carries, and a selector in Horarios', async () => {
    const user = userEvent.setup();
    const { SCHEDULE } = await import('../../../test/catalogFixture.js');
    getAdminCatalog.mockResolvedValue({
      ...ADMIN_CATALOG,
      locations: [
        { id: 'principal', name: 'Principal', address: '', active: true, schedule: SCHEDULE },
        { id: 'centro', name: 'Centro', address: 'Av. 1', active: true, schedule: SCHEDULE },
      ],
    });
    render(<ConfigSection />);
    await screen.findByText('Alex García');

    await user.click(screen.getByTestId('config-tab-locations'));
    expect(screen.getByTestId('location-row-centro')).toHaveTextContent('Av. 1');

    await user.click(screen.getByTestId('config-tab-schedule'));
    expect(screen.getByLabelText('Local')).toBeInTheDocument();
  });

  it('shows an error with a retry button when the catalog cannot be loaded', async () => {
    const user = userEvent.setup();
    getAdminCatalog.mockRejectedValueOnce(new Error('HTTP error! status: 500'));
    render(<ConfigSection />);

    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP error! status: 500');

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Alex García')).toBeInTheDocument();
    expect(getAdminCatalog).toHaveBeenCalledTimes(2);
  });

  it('refreshes the lists after a mutation', async () => {
    const user = userEvent.setup();
    const { createProfessional } = await import('../../../services/adminService.js');
    createProfessional.mockResolvedValue({ id: 'ana', name: 'Ana', active: true });
    render(<ConfigSection />);
    await screen.findByText('Alex García');

    getAdminCatalog.mockResolvedValue({
      ...ADMIN_CATALOG,
      professionals: [...ADMIN_CATALOG.professionals, { id: 'ana', name: 'Ana Nueva', specialty: 'x', experience: '1', active: true }],
    });
    await user.click(screen.getByRole('button', { name: /Nuevo profesional/ }));
    await user.type(screen.getByTestId('professional-name-input'), 'Ana Nueva');
    await user.click(screen.getByTestId('professional-save'));

    await waitFor(() => expect(screen.getByText('Ana Nueva')).toBeInTheDocument());
    expect(getAdminCatalog).toHaveBeenCalledTimes(2);
  });
});

describe('ConfigSection "Marca" tab', () => {
  it('shows the branding editor even when the catalog failed to load', async () => {
    const user = userEvent.setup();
    getAdminCatalog.mockRejectedValue(new Error('Sin conexión'));
    render(<ConfigSection />);
    await screen.findByText('Sin conexión');

    await user.click(screen.getByTestId('config-tab-branding'));

    expect(screen.getByTestId('config-tab-branding')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Nombre del negocio')).toBeInTheDocument();
    expect(screen.getByLabelText('Acento (hexadecimal)')).toBeInTheDocument();
  });

  it('opens the plan tab when the notice of the plan asks for it', async () => {
    render(<ConfigSection />);
    await screen.findByTestId('config-tab-professionals');
    window.dispatchEvent(new Event('bookingapp:open-plan'));
    await waitFor(() => expect(screen.getByTestId('config-tab-plan')).toHaveAttribute('aria-selected', 'true'));
  });
});
