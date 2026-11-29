// Login of the owner of the platform (spec 27). It is not linked from anywhere in the product: the
// owner types the address.

import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import BrandMark from '../../components/ui/BrandMark.jsx';
import Button from '../../components/ui/Button.jsx';
import { CONTROL_CLASSES, LABEL_CLASSES } from '../../components/ui/controls.js';
import PasswordInput from '../../components/ui/PasswordInput.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { ownerService } from '../../services/ownerService.js';
import { toast } from '../../ui/toast.js';

export default function OwnerLogin() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  // `undefined` while asking whether a session is already open.
  const [open, setOpen] = useState(undefined);

  useEffect(() => {
    let alive = true;
    ownerService.current()
      .then((owner) => { if (alive) setOpen(Boolean(owner)); })
      .catch(() => { if (alive) setOpen(false); });
    return () => { alive = false; };
  }, []);

  if (open) return <Navigate to="/owner/negocios" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    try {
      await ownerService.login(form.elements.email.value.trim(), form.elements.password.value);
      navigate('/owner/negocios', { replace: true });
    } catch (error) {
      toast.error(error.message);
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-screen-dvh items-center justify-center bg-linear-[135deg,var(--color-bg-primary)_0%,var(--color-bg-tertiary)_100%] px-3">
      <div className="w-full max-w-md rounded-lg border border-border bg-bg-secondary p-10 shadow-lg lte-sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="mb-2 font-display text-3xl font-bold [overflow-wrap:anywhere]">
            <BrandMark logoClassName="h-[1.2em] w-[1.2em]" />
          </h1>
          <p className="leading-loose text-text-secondary">Panel del dueño</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="email" className={LABEL_CLASSES}>Correo</label>
            <input id="email" name="email" type="email" required autoComplete="username" className={CONTROL_CLASSES} />
          </div>
          <div className="mb-6">
            <label htmlFor="password" className={LABEL_CLASSES}>Contraseña</label>
            <PasswordInput id="password" name="password" required autoComplete="current-password" className={CONTROL_CLASSES} />
          </div>
          <Button type="submit" size="sm" disabled={pending} className="w-full py-2! font-bold!">
            {pending ? (<><Spinner className="-my-0.5" barClassName="bg-primary-foreground" />Iniciando sesión...</>) : 'Iniciar sesión'}
          </Button>
        </form>
      </div>
    </main>
  );
}
