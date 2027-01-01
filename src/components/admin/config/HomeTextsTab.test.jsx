import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveHomeTexts } from '../../../services/adminService.js';
import { BrandingContext } from '../../../state/brandingState.jsx';
import { DEFAULT_COLORS } from '../../../theme/brandTheme.js';
import { toast } from '../../../ui/toast.js';
import HomeTextsTab from './HomeTextsTab.jsx';

vi.mock('../../../services/adminService.js', () => ({ saveHomeTexts: vi.fn() }));
vi.mock('../../../ui/toast.js', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const BRANDING = { businessName: null, colors: DEFAULT_COLORS, logoUrl: null, homeTexts: {} };

function renderTab(changes = {}) {
  const setBranding = vi.fn();
  render(
    <BrandingContext.Provider value={{ ...BRANDING, ...changes, setBranding }}>
      <HomeTextsTab />
    </BrandingContext.Provider>,
  );
  return { user: userEvent.setup(), setBranding };
}

const preview = () => within(screen.getByRole('region', { name: 'Vista previa de la portada' }));
const save = (user) => user.click(screen.getByRole('button', { name: 'Guardar' }));

beforeEach(() => vi.clearAllMocks());

describe('HomeTextsTab', () => {
  it('shows every field empty with its default as placeholder', () => {
    renderTab();
    const fields = screen.getAllByRole('textbox');
    expect(fields).toHaveLength(14);
    fields.forEach((field) => {
      expect(field).toHaveValue('');
      expect(field.placeholder).not.toBe('');
    });
    expect(screen.getByLabelText('Etiqueta')).toHaveAttribute('placeholder', 'Reservas Online');
    expect(screen.getByLabelText('Título de la tarjeta 3')).toHaveAttribute('placeholder', 'Premium');
  });

  it('uses the business name as the default title', () => {
    renderTab({ businessName: 'Club Norte' });
    expect(screen.getByLabelText('Título')).toHaveAttribute('placeholder', 'Club Norte');
    expect(preview().getByText('Club Norte')).toBeInTheDocument();
  });

  it('previews while typing, counts characters and publishes on save', async () => {
    const saved = { ...BRANDING, homeTexts: { heroSubtitle: 'Canchas por hora' } };
    saveHomeTexts.mockResolvedValue(saved);
    const { user, setBranding } = renderTab();

    await user.type(screen.getByLabelText('Bajada'), 'Canchas por hora ');
    await user.type(screen.getByLabelText('Título de la tarjeta 2'), 'Pádel');
    expect(screen.getByLabelText('Bajada')).toHaveAccessibleDescription('17/200');
    expect(preview().getByText('Canchas por hora')).toBeInTheDocument();
    expect(preview().getByText('Pádel')).toBeInTheDocument();
    expect(saveHomeTexts).not.toHaveBeenCalled();

    await save(user);
    expect(saveHomeTexts).toHaveBeenCalledWith({ heroSubtitle: 'Canchas por hora', cards: [{}, { title: 'Pádel' }, {}] });
    await waitFor(() => expect(setBranding).toHaveBeenCalledWith(saved));
    expect(toast.success).toHaveBeenCalledWith('Portada guardada');
  });

  it('"Restaurar texto original" empties the field and the default comes back', async () => {
    saveHomeTexts.mockResolvedValue(BRANDING);
    const { user } = renderTab({ homeTexts: { heroEyebrow: 'Turnos', footerTagline: 'Hasta pronto' } });
    expect(screen.getByLabelText('Etiqueta')).toHaveValue('Turnos');

    await user.click(screen.getByRole('button', { name: 'Restaurar texto original: Etiqueta' }));
    expect(screen.getByLabelText('Etiqueta')).toHaveValue('');
    expect(preview().getByText('Reservas Online')).toBeInTheDocument();

    await save(user);
    expect(saveHomeTexts).toHaveBeenCalledWith({ footerTagline: 'Hasta pronto', cards: [{}, {}, {}] });
  });

  it('keeps what was written and shows the message when saving fails', async () => {
    saveHomeTexts.mockRejectedValue(new Error('Sin conexión'));
    const { user, setBranding } = renderTab();
    await user.type(screen.getByLabelText('Título'), 'Canchas');
    await save(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    expect(screen.getByLabelText('Título')).toHaveValue('Canchas');
    expect(setBranding).not.toHaveBeenCalled();
  });
});
