// Page to ask for the link that changes the password (/recuperar and /n/<slug>/recuperar, spec 42).
// The backend answers the same message whether the email has an account or not.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { validate } from '../schemas/validate.js';
import { EMAIL_MAX, forgotPasswordSchema } from '../schemas/forms/password-reset.schema.js';
import { requestPasswordReset } from '../services/passwordResetService.js';
import { useTenantPath } from '../tenancy/tenant-context.jsx';
import AuthCard, { Field, LINK_CLASSES } from './password/AuthCard.jsx';

export default function ForgotPassword() {
  const tenantLink = useTenantPath();
  const [pending, setPending] = useState(false);
  // { kind: 'sent' | 'error', message }
  const [result, setResult] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const email = event.currentTarget.elements.email.value.trim();
    const invalid = validate(forgotPasswordSchema, { email });
    if (invalid) {
      setResult({ kind: 'error', message: invalid });
      return;
    }

    setPending(true);
    setResult(null);
    try {
      setResult({ kind: 'sent', message: await requestPasswordReset(email) });
    } catch (error) {
      setResult({ kind: 'error', message: error.message });
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthCard subtitle="Recuperar contraseña">
      <form noValidate onSubmit={handleSubmit}>
        <Field
          id="email"
          spacing="mb-6"
          label="Email"
          type="email"
          placeholder="Ingresa tu email"
          autoComplete="username"
          maxLength={EMAIL_MAX}
        />

        {result && (
          <p
            role={result.kind === 'sent' ? 'status' : 'alert'}
            className={`mb-4 text-sm ${result.kind === 'sent' ? 'text-text-secondary' : 'text-error'}`}
          >
            {result.message}
          </p>
        )}

        <Button type="submit" size="sm" disabled={pending} className="w-full py-2! font-bold!">
          {pending ? (
            <>
              <Spinner className="-my-0.5" barClassName="bg-primary-foreground" />
              Enviando...
            </>
          ) : 'Enviar enlace'}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <Link to={tenantLink('/login')} className={LINK_CLASSES}>Volver a iniciar sesión</Link>
      </div>
    </AuthCard>
  );
}
