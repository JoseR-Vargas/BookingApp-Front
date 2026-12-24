// Page of the link of the email of confirmation (/verificar?token=..., spec 34). The token in the address is
// the only credential: the backend decides whether it is valid, single use and not expired.

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import BrandMark from '../components/ui/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { apiClient } from '../core/apiClient.js';

const NO_TOKEN = 'El enlace no es válido. Abre el enlace completo que te enviamos por correo.';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  // { status: 'checking' | 'ok' | 'error', slug?, message? }
  const [state, setState] = useState(token ? { status: 'checking' } : { status: 'error', message: NO_TOKEN });

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    apiClient.get(`/api/signup/verify?token=${encodeURIComponent(token)}`)
      .then((answer) => { if (alive) setState({ status: 'ok', slug: answer.slug }); })
      .catch((error) => { if (alive) setState({ status: 'error', message: error.message }); });
    return () => { alive = false; };
  }, [token]);

  return (
    <main className="flex min-h-screen-dvh items-center justify-center bg-bg-primary px-3 py-8">
      <div className="w-full max-w-md rounded-lg border border-border bg-bg-secondary p-8 text-center shadow-lg">
        <h1 className="mb-6 font-display text-2xl font-bold"><BrandMark logoClassName="h-[1.2em] w-[1.2em]" /></h1>
        {state.status === 'checking' && (
          <div className="flex items-center justify-center gap-3 text-text-secondary"><Spinner /><span>Confirmando tu correo...</span></div>
        )}
        {state.status === 'ok' && (
          <>
            <h2 className="mb-2 text-xl font-bold">Correo confirmado</h2>
            <p className="mb-6 text-text-secondary">Tu negocio ya está abierto a tus clientes y empiezan tus 21 días de prueba gratis.</p>
            <Button href={`/n/${state.slug}/admin`}>Ir a mi panel</Button>
          </>
        )}
        {state.status === 'error' && (
          <>
            <h2 className="mb-2 text-xl font-bold">No pudimos confirmar tu correo</h2>
            <p className="mb-6 text-text-secondary">{state.message}</p>
            {/* No valid token, no business: /login would open the default one (SPEC 44). */}
            <Button href="/">Volver al inicio</Button>
          </>
        )}
      </div>
    </main>
  );
}
