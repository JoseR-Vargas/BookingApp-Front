import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteHeroImage, saveHeroImage, saveHomeTexts } from '../../../services/adminService.js';
import { BrandingContext } from '../../../state/brandingState.jsx';
import { DEFAULT_COLORS } from '../../../theme/brandTheme.js';
import { resizeToFitJpeg } from '../../../utils/resizeImage.js';
import { toast } from '../../../ui/toast.js';
import HomeTextsTab from './HomeTextsTab.jsx';

vi.mock('../../../services/adminService.js', () => ({ saveHomeTexts: vi.fn(), saveHeroImage: vi.fn(), deleteHeroImage: vi.fn() }));
vi.mock('../../../utils/resizeImage.js', async (original) => ({ ...(await original()), resizeToFitJpeg: vi.fn() }));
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

describe('hero photo (SPEC 61)', () => {
  const HERO = { url: '/api/branding/hero-image?v=7', focus: { x: 20, y: 80 }, intensity: 'soft' };
  const DATA_URL = 'data:image/jpeg;base64,AAAA';
  const pick = (user) => user.upload(screen.getByLabelText('Elegir foto'), new File(['x'], 'local.jpg', { type: 'image/jpeg' }));
  const frames = () => screen.getByRole('region', { name: 'Vista previa de la cabecera' });

  it('previews a picked photo on phone and desktop, and publishes it only on save', async () => {
    resizeToFitJpeg.mockResolvedValue({ dataUrl: DATA_URL, width: 4000, height: 3000 });
    const saved = { ...BRANDING, heroImage: HERO };
    saveHeroImage.mockResolvedValue(saved);
    const { user, setBranding } = renderTab();
    await pick(user);

    expect(await screen.findByRole('img', { name: 'Celular' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Computadora' })).toBeInTheDocument();
    frames().querySelectorAll('img').forEach((photo) => expect(photo).toHaveAttribute('src', DATA_URL));
    expect(screen.queryByText(/puede verse borrosa/)).toBeNull();
    expect(screen.getByLabelText('Media')).toBeChecked();
    expect(saveHeroImage).not.toHaveBeenCalled();

    await save(user);
    expect(saveHeroImage).toHaveBeenCalledWith({ dataUrl: DATA_URL, focus: { x: 50, y: 50 }, intensity: 'medium' });
    await waitFor(() => expect(setBranding).toHaveBeenCalledWith(saved));
    expect(saveHomeTexts).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Portada guardada');
  });

  it('warns about a small photo and still accepts it', async () => {
    resizeToFitJpeg.mockResolvedValue({ dataUrl: DATA_URL, width: 600, height: 400 });
    const { user } = renderTab();
    await pick(user);
    expect(await screen.findByText('La foto es chica y puede verse borrosa. Recomendamos al menos 800 px en su lado menor.')).toBeInTheDocument();
    expect(frames()).toBeInTheDocument();
  });

  it('shows why a file is refused and keeps the saved photo', async () => {
    resizeToFitJpeg.mockRejectedValue(new Error('No pudimos leer la imagen. Usa un PNG, JPG o WebP.'));
    const { user } = renderTab({ heroImage: HERO });
    await user.upload(screen.getByLabelText('Cambiar foto'), new File(['x'], 'rota.jpg', { type: 'image/jpeg' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos leer la imagen');
    expect(frames().querySelector('img').src).toContain(HERO.url);
  });

  it('changes focus and intensity without uploading the file again', async () => {
    saveHeroImage.mockResolvedValue({ ...BRANDING, heroImage: HERO });
    const { user } = renderTab({ heroImage: HERO });
    fireEvent.change(screen.getByLabelText('Horizontal'), { target: { value: '35' } });
    await user.click(screen.getByLabelText('Intensa'));
    expect(frames().querySelector('img')).toHaveStyle({ objectPosition: '35% 80%' });
    await save(user);
    expect(saveHeroImage).toHaveBeenCalledWith({ focus: { x: 35, y: 80 }, intensity: 'strong' });
  });

  it('a tap on the photo moves the focus, within its limits', () => {
    renderTab({ heroImage: HERO });
    const picker = screen.getByTestId('hero-focus');
    picker.getBoundingClientRect = () => ({ left: 100, top: 50, width: 200, height: 100 });
    fireEvent.click(picker, { clientX: 250, clientY: 60 });
    expect(screen.getByLabelText('Horizontal')).toHaveValue('75');
    expect(screen.getByLabelText('Vertical')).toHaveValue('10');
    fireEvent.click(picker, { clientX: 301, clientY: 40 });
    expect(screen.getByLabelText('Horizontal')).toHaveValue('100');
    expect(screen.getByLabelText('Vertical')).toHaveValue('0');
  });

  it('removes the saved photo on save, and asks nothing for one that was never saved', async () => {
    deleteHeroImage.mockResolvedValue(BRANDING);
    const { user } = renderTab({ heroImage: HERO });
    await user.click(screen.getByRole('button', { name: 'Quitar foto' }));
    expect(screen.queryByRole('region', { name: 'Vista previa de la cabecera' })).toBeNull();
    expect(deleteHeroImage).not.toHaveBeenCalled();
    await save(user);
    expect(deleteHeroImage).toHaveBeenCalledTimes(1);
    expect(saveHeroImage).not.toHaveBeenCalled();
  });

  it('when the texts fail after the photo, the photo is published and the texts stay', async () => {
    const saved = { ...BRANDING, heroImage: { ...HERO, intensity: 'strong' } };
    saveHeroImage.mockResolvedValue(saved);
    saveHomeTexts.mockRejectedValue(new Error('Sin conexión'));
    const { user, setBranding } = renderTab({ heroImage: HERO });
    await user.click(screen.getByLabelText('Intensa'));
    await user.type(screen.getByLabelText('Título'), 'Canchas');
    await save(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    expect(setBranding).toHaveBeenCalledWith(saved);
    expect(screen.getByLabelText('Título')).toHaveValue('Canchas');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('when the photo fails, it stays in the form and the texts are not sent', async () => {
    saveHeroImage.mockRejectedValue(new Error('Sin conexión'));
    const { user } = renderTab({ heroImage: HERO });
    await user.click(screen.getByLabelText('Intensa'));
    await user.type(screen.getByLabelText('Título'), 'Canchas');
    await save(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    expect(screen.getByLabelText('Intensa')).toBeChecked();
    expect(screen.getByLabelText('Título')).toHaveValue('Canchas');
    expect(saveHomeTexts).not.toHaveBeenCalled();
  });
});
