// Notice of the email that is not confirmed yet (spec 34): the business stays closed to its clients until the
// owner opens the link sent by email. It offers to send the link again. It renders nothing once confirmed.
//
// `verified` comes from the session state when the page already has it (the panel). Without it (the wizard)
// the notice asks the session itself.

import { useEffect, useState } from 'react';
import { getSessionState, resendEmailVerification } from '../../services/adminService.js';
import { toast } from '../../ui/toast.js';
import Button from '../ui/Button.jsx';

export default function EmailVerificationNotice({ verified }) {
  const [own, setOwn] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (verified !== undefined) return undefined;
    let alive = true;
    // A courtesy: if the state cannot be read the page works without the notice.
    getSessionState().then((state) => { if (alive) setOwn(state.emailVerified); }).catch(() => {});
    return () => { alive = false; };
  }, [verified]);

  const confirmed = verified === undefined ? own : verified;
  if (confirmed) return null;

  const send = async () => {
    setSending(true);
    try {
      await resendEmailVerification();
      toast.success('Te enviamos el enlace. Revisa tu correo.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div role="alert" data-testid="email-verification-notice" className="mb-6 rounded-lg border border-error bg-error/10 p-4 text-sm">
      <p className="mb-3">
        <strong>Confirma tu correo.</strong>{' '}
        Te enviamos un enlace. Hasta que lo abras, tus clientes todavía no ven tu negocio, y tus 21 días de prueba gratis empiezan al confirmar.
      </p>
      <Button size="sm" variant="secondary" disabled={sending} onClick={send}>Enviar el enlace otra vez</Button>
    </div>
  );
}
