// Spec 28: the checklist at the top follows the saves of the four steps.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The tabs are under test elsewhere: here each one only reports a save, like the real ones do.
vi.mock('../components/admin/config/ServicesTab.jsx', () => ({ default: ({ onChanged }) => <button type="button" onClick={onChanged}>guardar servicio</button> }));
vi.mock('../components/admin/config/ProfessionalsTab.jsx', () => ({ default: ({ onChanged }) => <button type="button" onClick={onChanged}>guardar equipo</button> }));
vi.mock('../components/admin/config/ScheduleTab.jsx', () => ({ default: ({ onChanged }) => <button type="button" onClick={onChanged}>guardar horarios</button> }));
vi.mock('../components/admin/config/ShareTab.jsx', () => ({ default: ({ onChanged }) => <button type="button" onClick={onChanged}>guardar página</button> }));
vi.mock('../ui/toast.js', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../services/adminService.js', () => ({
  getAdminCatalog: vi.fn(),
  getSessionState: vi.fn(async () => ({ emailVerified: true })),
  resendEmailVerification: vi.fn(),
}));

import { getAdminCatalog } from '../services/adminService.js';
import Setup from './Setup.jsx';

const withData = {
  professionals: [{ id: 'p' }], services: [{ id: 's' }], locations: [],
  schedule: {}, publicAvailability: { enabled: false },
};
const noData = { ...withData, professionals: [], services: [] };

let scrollTo;
beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const open = async (catalog) => {
  getAdminCatalog.mockResolvedValue(catalog);
  render(<MemoryRouter><Setup /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Tu servicio' });
  return userEvent.setup();
};

describe('the checklist of the four steps (spec 28)', () => {
  it('goes back to the top and marks the hours as done after saving them', async () => {
    const actor = await open(withData);
    await actor.click(screen.getByTestId('setup-step-schedule'));
    await actor.click(await screen.findByRole('button', { name: 'guardar horarios' }));

    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' }));
    expect(screen.getByTestId('setup-step-schedule')).toHaveAttribute('data-done', 'true');
    // The next step to do is the public page.
    expect(screen.getByTestId('setup-step-share')).toHaveAttribute('data-next', 'true');
    expect(screen.getByTestId('setup-progress')).toHaveTextContent('Llevas 3 de 4 pasos. Sigue con: Tu página pública.');
  });

  it('does the same after saving the service, the team and the public page', async () => {
    const actor = await open(noData);
    await actor.click(await screen.findByRole('button', { name: 'guardar servicio' }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));

    await actor.click(screen.getByTestId('setup-step-professionals'));
    await actor.click(await screen.findByRole('button', { name: 'guardar equipo' }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(2));

    await actor.click(screen.getByTestId('setup-step-share'));
    await actor.click(await screen.findByRole('button', { name: 'guardar página' }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(3));
  });

  it('stays still once the four steps are done, and says so', async () => {
    const actor = await open(withData);
    await actor.click(screen.getByTestId('setup-step-schedule'));
    await actor.click(await screen.findByRole('button', { name: 'guardar horarios' }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(1));
    await actor.click(screen.getByTestId('setup-step-share'));
    await actor.click(await screen.findByRole('button', { name: 'guardar página' }));

    await waitFor(() => expect(screen.getByTestId('setup-progress')).toHaveTextContent('¡Listo! Los cuatro pasos están completos.'));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('does not move when the catalog cannot be read after the save', async () => {
    const actor = await open(withData);
    getAdminCatalog.mockRejectedValue(new Error('sin conexión'));
    await actor.click(screen.getByTestId('setup-step-schedule'));
    await actor.click(await screen.findByRole('button', { name: 'guardar horarios' }));

    await waitFor(() => expect(getAdminCatalog).toHaveBeenCalledTimes(2));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
