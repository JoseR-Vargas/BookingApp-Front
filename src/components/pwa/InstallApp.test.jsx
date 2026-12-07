import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const hook = vi.hoisted(() => ({ value: null }));
vi.mock('../../pwa/installPrompt.js', () => ({ useInstallPrompt: () => hook.value }));

import InstallAppCard from './InstallAppCard.jsx';
import InstallAppGuide from './InstallAppGuide.jsx';

const prompt = (over = {}) => ({
  state: 'can-install',
  needsSafari: false,
  dismissed: false,
  install: vi.fn(),
  dismiss: vi.fn(),
  ...over,
});

beforeEach(() => { hook.value = prompt(); });

describe('InstallAppCard (spec 37)', () => {
  it('invites to install on Android, and the button opens the native install', async () => {
    const actor = userEvent.setup();
    render(<InstallAppCard onGuide={vi.fn()} />);
    expect(screen.getByText('Instala BookingApp en tu celular')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Instalar' }));
    expect(hook.value.install).toHaveBeenCalledTimes(1);
  });

  it('on iPhone the button opens the guide instead of the native install', async () => {
    hook.value = prompt({ state: 'ios-guide' });
    const onGuide = vi.fn();
    const actor = userEvent.setup();
    render(<InstallAppCard onGuide={onGuide} />);
    await actor.click(screen.getByRole('button', { name: 'Cómo instalarla' }));
    expect(onGuide).toHaveBeenCalledTimes(1);
    expect(hook.value.install).not.toHaveBeenCalled();
  });

  it('can be closed, and then it asks the phone to remember it', async () => {
    const actor = userEvent.setup();
    render(<InstallAppCard onGuide={vi.fn()} />);
    await actor.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(hook.value.dismiss).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['unavailable', {}],
    ['installed', {}],
    ['can-install', { dismissed: true }],
    ['ios-guide', { dismissed: true }],
  ])('shows nothing when the state is %s %j', (state, over) => {
    hook.value = prompt({ state, ...over });
    const { container } = render(<InstallAppCard onGuide={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('InstallAppGuide (spec 37)', () => {
  it('explains the 3 steps of the iPhone', () => {
    render(<InstallAppGuide open onClose={vi.fn()} needsSafari={false} />);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleName('Instala BookingApp en tu iPhone');
    const steps = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/Compartir/);
    expect(steps[1]).toMatch(/Añadir a pantalla de inicio/);
    expect(steps[2]).toMatch(/Añadir/);
  });

  it('tells to open the address in Safari when the browser is another one', () => {
    render(<InstallAppGuide open onClose={vi.fn()} needsSafari />);
    expect(screen.getByText(/Abre esta dirección en Safari/)).toBeInTheDocument();
  });

  it('does not say it when it already is Safari', () => {
    render(<InstallAppGuide open onClose={vi.fn()} needsSafari={false} />);
    expect(screen.queryByText(/Abre esta dirección en Safari/)).not.toBeInTheDocument();
  });

  it('closes with its button', async () => {
    const onClose = vi.fn();
    const actor = userEvent.setup();
    render(<InstallAppGuide open onClose={onClose} needsSafari={false} />);
    await actor.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
