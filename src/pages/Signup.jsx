// Public sign-up page (/empezar, spec 21): one form creates the business and its first owner, and the
// visitor lands in the setup wizard already signed in, where the notice "Confirma tu correo" waits
// (spec 34). The trial is the Pro one of 21 days, with no card and no plan to choose (spec 51).

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BrandMark from '../components/ui/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import CountrySelect from '../components/ui/CountrySelect.jsx';
import { CONTROL_CLASSES, LABEL_CLASSES } from '../components/ui/controls.js';
import PasswordInput from '../components/ui/PasswordInput.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { getSignupCountries, signUpBusiness } from '../services/signupService.js';
import { slugify, slugifyWhileTyping } from '../tenancy/tenant-slug.js';

function Field({ id, label, hint, ...inputProps }) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className={LABEL_CLASSES}>{label}</label>
      {/* A password shows a button to see what was typed: the owner invents it here. */}
      {inputProps.type === 'password'
        ? <PasswordInput id={id} name={id} className={CONTROL_CLASSES} {...inputProps} />
        : <input id={id} name={id} className={CONTROL_CLASSES} {...inputProps} />}
      {hint && <p className="mt-1 text-xs text-text-secondary">{hint}</p>}
    </div>
  );
}

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ businessName: '', adminName: '', email: '', password: '', slug: '', country: '' });
  const [countries, setCountries] = useState([]);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    getSignupCountries().then((codes) => { if (mounted) setCountries(codes); });
    return () => { mounted = false; };
  }, []);

  const change = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => {
      const next = { ...current, [key]: value };
      // The address follows the name until the visitor edits it.
      if (key === 'businessName' && !slugTouched) next.slug = slugify(value);
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const created = await signUpBusiness({
        businessName: form.businessName.trim(),
        adminName: form.adminName.trim(),
        email: form.email.trim(),
        password: form.password,
        slug: slugify(form.slug),
        country: form.country,
      });
      // Only when the backend runs the trial with a card (SIGNUP_TRIAL=card, spec 35): the owner goes
      // to Mercado Pago to authorize it. By default there is no card (spec 51).
      if (created.checkoutUrl) {
        window.location.assign(created.checkoutUrl);
        return;
      }
      navigate(`/n/${created.slug}/asistente`);
    } catch (err) {
      setError(err.message);
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-screen-dvh items-center justify-center bg-bg-primary px-3 py-8">
      <div className="w-full max-w-md rounded-lg border border-border bg-bg-secondary p-8 shadow-lg">
        <div className="mb-6 text-center">
          <h1 className="mb-2 font-display text-2xl font-bold"><BrandMark logoClassName="h-[1.2em] w-[1.2em]" /></h1>
          <p className="leading-loose text-text-secondary">Crea tu negocio y empieza a recibir reservas.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <Field id="businessName" label="Nombre del negocio" value={form.businessName} onChange={change('businessName')} autoComplete="organization" />
          <Field
            id="slug"
            label="Dirección de tu negocio"
            value={form.slug}
            onChange={(event) => { setSlugTouched(true); setForm((current) => ({ ...current, slug: slugifyWhileTyping(event.target.value) })); }}
            hint={form.slug ? `Tus clientes entrarán por /n/${form.slug}` : 'Letras minúsculas, números y guiones.'}
          />
          {/* With only one country there is nothing to choose: the backend uses it (spec 60). */}
          {countries.length > 1 && (
            <CountrySelect
              className="mb-4"
              codes={countries}
              value={form.country}
              onChange={(country) => setForm((current) => ({ ...current, country }))}
            />
          )}
          <Field id="adminName" label="Tu nombre" value={form.adminName} onChange={change('adminName')} autoComplete="name" />
          <Field id="email" label="Correo" type="email" value={form.email} onChange={change('email')} autoComplete="email" />
          <Field id="password" label="Contraseña (mínimo 10 caracteres)" type="password" value={form.password} onChange={change('password')} autoComplete="new-password" />

          {error && <p role="alert" data-testid="signup-error" className="mb-4 text-sm text-error">{error}</p>}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Spinner /> : 'Crear mi negocio y empezar la prueba'}
          </Button>
          <p className="mt-3 text-center text-xs text-text-secondary">
            21 días gratis, sin tarjeta. Al terminar eliges un plan para seguir.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-text-secondary">
          ¿Ya tienes un negocio? Entra por la dirección de tu negocio, o <Link to="/" className="text-accent">vuelve a la portada</Link>.
        </p>
      </div>
    </main>
  );
}
