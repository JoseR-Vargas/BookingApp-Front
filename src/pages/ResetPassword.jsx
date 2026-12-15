// Page of the link of the email that changes the password (/restablecer?token=... and
// /n/<slug>/restablecer?token=..., spec 42). The token is read from the address and only sent in the
// request body: it is never written to localStorage or sessionStorage. The reset opens no session.

import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { validate } from '../schemas/validate.js';
import { PASSWORD_MAX, resetPasswordSchema } from '../schemas/forms/password-reset.schema.js';
import { BAD_LINK_MESSAGE, resetPassword } from '../services/passwordResetService.js';
import { useTenantPath } from '../tenancy/tenant-context.jsx';
import AuthCard, { Field, LINK_CLASSES } from './password/AuthCard.jsx';

export default function ResetPassword() {
  const tenantLink = useTenantPath();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [pending, setPending] = useState(false);
  // { kind: 'invalid' (checked here) | 'failed' (400 of the backend) | 'done', message }
  const [result, setResult] = useState(token ? null : { kind: 'failed', message: BAD_LINK_MESSAGE });

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { password, confirm } = event.currentTarget.elements;
    const values = { password: password.value, confirm: confirm.value };
    const invalid = validate(resetPasswordSchema, values);
    if (invalid) {
      setResult({ kind: 'invalid', message: invalid });
      return;
    }

    setPending(true);
    setResult(null);
    try {
      setResult({ kind: 'done', message: await resetPassword(token, values.password) });
    } catch (error) {
      setResult({ kind: 'failed', message: error.message });
    } finally {
      setPending(false);
    }
  };

  if (result && result.kind === 'done') {
    return (
      <AuthCard subtitle="Cambiar contraseña">
        <p role="status" className="mb-6 text-center text-text-secondary">{result.message}</p>
        <Button size="sm" className="w-full py-2! font-bold!" onClick={() => navigate(tenantLink('/login'))}>
          Ir a iniciar sesión
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard subtitle="Cambiar contraseña">
      {token && (
        <form noValidate onSubmit={handleSubmit}>
          <Field
            id="password"
            spacing="mb-4"
            label="Contraseña nueva"
            type="password"
            placeholder="Mínimo 10 caracteres"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
          />
          <Field
            id="confirm"
            spacing="mb-6"
            label="Repetí la contraseña"
            type="password"
            placeholder="Repetí la contraseña nueva"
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
            ) : 'Cambiar contraseña'}
          </Button>
        </form>
      )}

      {!token && <p role="alert" className="mb-4 text-center text-sm text-error">{result.message}</p>}

      {result && result.kind === 'failed' && (
        <div className="mt-6 text-center">
          <Link to={tenantLink('/recuperar')} className={LINK_CLASSES}>Pedir un enlace nuevo</Link>
        </div>
      )}
    </AuthCard>
  );
}
