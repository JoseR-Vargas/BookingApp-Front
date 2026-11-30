import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMockHttp, restoreHttp } from '../../test/mockHttp.js';

vi.mock('../../ui/toast.js', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from '../../ui/toast.js';
import EmailVerificationNotice from './EmailVerificationNotice.jsx';

let calls;
let resend;

beforeEach(() => {
  calls = [];
  resend = { ok: true, status: 200, json: async () => ({ ok: true }) };
  installMockHttp(vi.fn(async (url, init) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    calls.push([init.method, path]);
    if (path === '/api/admin/session') {
      return { ok: true, status: 200, json: async () => ({ ok: true, user: { role: 'owner' }, emailVerified: false }) };
    }
    return resend;
  }));
  vi.clearAllMocks();
});
afterEach(() => restoreHttp());

describe('EmailVerificationNotice (spec 34)', () => {
  it('renders nothing once the email is confirmed', () => {
    const { container } = render(<EmailVerificationNotice verified />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says the business is closed to clients until the email is confirmed, and offers the link again', () => {
    render(<EmailVerificationNotice verified={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Confirma tu correo');
    expect(screen.getByRole('alert')).toHaveTextContent('tus clientes todavía no ven tu negocio');
    expect(screen.getByRole('button', { name: 'Enviar el enlace otra vez' })).toBeInTheDocument();
  });

  it('sends the link again and says so', async () => {
    const actor = userEvent.setup();
    render(<EmailVerificationNotice verified={false} />);
    await actor.click(screen.getByRole('button', { name: 'Enviar el enlace otra vez' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Te enviamos el enlace. Revisa tu correo.'));
    expect(calls).toContainEqual(['POST', '/api/admin/email/resend']);
  });

  it('shows the message of the backend when it refuses (too many links)', async () => {
    resend = { ok: false, status: 429, text: async () => JSON.stringify({ message: 'Pediste demasiados enlaces. Inténtalo de nuevo en una hora.' }) };
    const actor = userEvent.setup();
    render(<EmailVerificationNotice verified={false} />);
    await actor.click(screen.getByRole('button', { name: 'Enviar el enlace otra vez' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Pediste demasiados enlaces. Inténtalo de nuevo en una hora.'));
  });

  it('asks the session itself when nobody told it (the wizard has no session state)', async () => {
    render(<EmailVerificationNotice />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Confirma tu correo');
    expect(calls).toContainEqual(['GET', '/api/admin/session']);
  });
});
