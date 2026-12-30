import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const hook = vi.hoisted(() => ({ value: null, options: [] }));
vi.mock('../../pwa/installPrompt.js', () => ({
  CLIENT_DISMISSED_KEY: 'install-prompt:client:dismissed',
  useInstallPrompt: (options) => {
    hook.options.push(options);
    return hook.value;
  },
}));
vi.mock('../../state/brandingState.jsx', () => ({ useBranding: () => ({ businessName: 'Barbería Sur' }) }));
const tenant = vi.hoisted(() => ({ slug: 'sur' }));
vi.mock('../../tenancy/tenant-resolver.js', () => ({ currentTenantSlug: () => tenant.slug }));

import ClientInstallButton from './ClientInstallButton.jsx';
import ClientInstallCard from './ClientInstallCard.jsx';

const prompt = (over = {}) => ({
  state: 'can-install',
  needsSafari: false,
  dismissed: false,
  install: vi.fn(),
  dismiss: vi.fn(),
  ...over,
});

beforeEach(() => {
  hook.value = prompt();
  hook.options = [];
  tenant.slug = 'sur';
});

describe('the client app is only offered inside a business (spec 50)', () => {
  it('a page with no business shows neither the card nor the entry', () => {
    tenant.slug = null;
    const card = render(<ClientInstallCard />);
    expect(card.container).toBeEmptyDOMElement();
    const button = render(<ClientInstallButton />);
    expect(button.container).toBeEmptyDOMElement();
  });
});

describe('ClientInstallCard (spec 50)', () => {
  it('invites to install the app of the business after booking, and on Android opens the native install', async () => {
    const actor = userEvent.setup();
    render(<ClientInstallCard />);
    expect(screen.getByText('Instala la app de Barbería Sur para reservar más rápido')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Instalar app' }));
    expect(hook.value.install).toHaveBeenCalledTimes(1);
  });

  it('remembers its closing on the key of the client app, not the one of the panel', async () => {
    const actor = userEvent.setup();
    render(<ClientInstallCard />);
    await actor.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(hook.value.dismiss).toHaveBeenCalledTimes(1);
    expect(hook.options).toContainEqual({ dismissKey: 'install-prompt:client:dismissed' });
  });

  it('on iPhone opens the guide of 3 steps instead of the native install', async () => {
    hook.value = prompt({ state: 'ios-guide' });
    const actor = userEvent.setup();
    render(<ClientInstallCard />);
    await actor.click(screen.getByRole('button', { name: 'Instalar app' }));
    expect(await screen.findByRole('alertdialog', { name: 'Instala la app en tu iPhone' })).toBeInTheDocument();
    expect(hook.value.install).not.toHaveBeenCalled();
  });

  it.each([
    ['unavailable', {}],
    ['installed', {}],
    ['can-install', { dismissed: true }],
    ['ios-guide', { dismissed: true }],
  ])('shows nothing when the state is %s %j', (state, over) => {
    hook.value = prompt({ state, ...over });
    const { container } = render(<ClientInstallCard />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ClientInstallButton (spec 50)', () => {
  it('is a fixed entry on Android that opens the native install', async () => {
    const actor = userEvent.setup();
    render(<ClientInstallButton />);
    await actor.click(screen.getByRole('button', { name: 'Instalar app' }));
    expect(hook.value.install).toHaveBeenCalledTimes(1);
  });

  it('on iPhone opens the guide, and tells to use Safari from another browser', async () => {
    hook.value = prompt({ state: 'ios-guide', needsSafari: true });
    const actor = userEvent.setup();
    render(<ClientInstallButton />);
    await actor.click(screen.getByRole('button', { name: 'Instalar app' }));
    expect(await screen.findByText(/Abre esta dirección en Safari/)).toBeInTheDocument();
  });

  it('stays even after the card was closed: it is the entry that always remains', () => {
    hook.value = prompt({ dismissed: true });
    render(<ClientInstallButton />);
    expect(screen.getByRole('button', { name: 'Instalar app' })).toBeInTheDocument();
  });

  it.each(['unavailable', 'installed'])('shows nothing when the state is %s', (state) => {
    hook.value = prompt({ state });
    const { container } = render(<ClientInstallButton />);
    expect(container).toBeEmptyDOMElement();
  });
});
