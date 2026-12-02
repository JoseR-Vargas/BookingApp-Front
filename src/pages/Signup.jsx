// Public sign-up page (/empezar, spec 21): one form creates the business and its first owner, and the
// visitor lands in the setup wizard already signed in.

import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import BrandMark from '../components/ui/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import { CONTROL_CLASSES, LABEL_CLASSES } from '../components/ui/controls.js';
import PasswordInput from '../components/ui/PasswordInput.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { apiClient } from '../core/apiClient.js';
import { signUpBusiness } from '../services/signupService.js';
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

// The plans the visitor can try (spec 35): the free one is not a plan to try, the trial is the paid ones'.
const PAID_PLANS = [
  { id: 'pro', name: 'Pro', detail: '12 profesionales, 2 locales, 500 reservas al mes' },
  { id: 'negocio', name: 'Negocio', detail: '20 profesionales, 5 locales, 2000 reservas al mes' },
];

const priceOf = (price) => (price ? `$ ${new Intl.NumberFormat('es-UY').format(price.amount)} ${price.currency}/mes` : '');

export default function Signup() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const wanted = params.get('plan');
  const [planId, setPlanId] = useState(PAID_PLANS.some((plan) => plan.id === wanted) ? wanted : 'pro');
  // The prices come from the backend; without them the plans show with no price.
  const [prices, setPrices] = useState({});
  useEffect(() => {
    apiClient.get('/api/plans')
      .then((answer) => setPrices(Object.fromEntries((answer.plans || []).filter((item) => item.price).map((item) => [item.id, item.price]))))
      .catch(() => {});
  }, []);
  const [form, setForm] = useState({ businessName: '', adminName: '', email: '', password: '', slug: '' });
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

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
        planId,
      });
      // With a card the owner goes to Mercado Pago to authorize it: nothing is charged during the trial.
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
          <Field id="adminName" label="Tu nombre" value={form.adminName} onChange={change('adminName')} autoComplete="name" />
          <Field id="email" label="Correo" type="email" value={form.email} onChange={change('email')} autoComplete="email" />
          <Field id="password" label="Contraseña (mínimo 10 caracteres)" type="password" value={form.password} onChange={change('password')} autoComplete="new-password" />

          <fieldset className="mb-4">
            <legend className={LABEL_CLASSES}>Plan que vas a probar</legend>
            <div className="grid grid-cols-2 gap-2">
              {PAID_PLANS.map((plan) => (
                <label
                  key={plan.id}
                  className={`flex cursor-pointer flex-col gap-1 rounded-lg border p-3 text-sm ${planId === plan.id ? 'border-primary-line bg-accent-muted' : 'border-border'}`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="plan" value={plan.id} checked={planId === plan.id} onChange={() => setPlanId(plan.id)} />
                    {plan.name}
                  </span>
                  <span className="text-text-secondary">{priceOf(prices[plan.id])}</span>
                  <span className="text-xs text-text-secondary">{plan.detail}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {error && <p role="alert" data-testid="signup-error" className="mb-4 text-sm text-error">{error}</p>}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Spinner /> : 'Crear mi negocio y empezar la prueba'}
          </Button>
          <p className="mt-3 text-center text-xs text-text-secondary">
            Te pedimos tu tarjeta en Mercado Pago para empezar la prueba. No se cobra nada durante 21 días y puedes cancelar antes.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-text-secondary">
          ¿Ya tienes un negocio? Entra por la dirección de tu negocio, o <Link to="/" className="text-accent">vuelve a la portada</Link>.
        </p>
      </div>
    </main>
  );
}
