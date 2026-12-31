// Page of the invitation link (/n/<slug>/activar?token=..., spec 51): the admin of a business created by
// the owner of the platform creates the password. It mirrors the reset page (spec 42): same card, same
// rules (twice, 10 to 128 characters, checked here before sending). The token is read from the address
// and only sent in the request body: it is never written to localStorage or sessionStorage.

import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { validate } from '../schemas/validate.js';
import { PASSWORD_MAX, resetPasswordSchema } from '../schemas/forms/password-reset.schema.js';
import { BAD_INVITATION_MESSAGE, acceptInvitation } from '../services/invitationService.js';
import { useTenantPath } from '../tenancy/tenant-context.jsx';
import AuthCard, { Field } from './password/AuthCard.jsx';

const SUBTITLE = 'Activa tu negocio';

export default function ActivateAccount() {
  const tenantLink = useTenantPath();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [pending, setPending] = useState(false);
  // { kind: 'failed' (checked here or refused by the backend) | 'done', message }
  const [result, setResult] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { password, confirm } = event.currentTarget.elements;
    const values = { password: password.value, confirm: confirm.value };
    const invalid = validate(resetPasswordSchema, values);
    if (invalid) {
      setResult({ kind: 'failed', message: invalid });
      return;
    }

    setPending(true);
    setResult(null);
    try {
      setResult({ kind: 'done', message: await acceptInvitation(token, values.password) });
    } catch (error) {
      setResult({ kind: 'failed', message: error.message });
    } finally {
      setPending(false);
    }
  };

  if (!token) {
    return (
      <AuthCard subtitle={SUBTITLE}>
        <p role="alert" className="mb-4 text-center text-sm text-error">{BAD_INVITATION_MESSAGE}</p>
      </AuthCard>
    );
  }

  if (result && result.kind === 'done') {
    return (
      <AuthCard subtitle={SUBTITLE}>
        <p role="status" className="mb-6 text-center text-text-secondary">{result.message}</p>
        <Button size="sm" className="w-full py-2! font-bold!" onClick={() => navigate(tenantLink('/login'))}>
          Ir a iniciar sesión
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard subtitle={SUBTITLE}>
      <form noValidate onSubmit={handleSubmit}>
        <Field
          id="password"
          spacing="mb-4"
          label="Contraseña"
          type="password"
          placeholder="Mínimo 10 caracteres"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX}
        />
        <Field
          id="confirm"
          spacing="mb-6"
          label="Repite la contraseña"
          type="password"
          placeholder="Repite la contraseña"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX}
        />

        {result && <p role="alert" className="mb-4 text-sm text-error">{result.message}</p>}

        <Button type="submit" size="sm" disabled={pending} className="w-full py-2! font-bold!">
          {pending ? (
            <>
              <Spinner className="-my-0.5" barClassName="bg-primary-foreground" />
              Guardando...
            </>
          ) : 'Crear contraseña'}
        </Button>
      </form>
    </AuthCard>
  );
}
