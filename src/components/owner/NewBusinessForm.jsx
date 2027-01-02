// The owner of the platform adds a business (spec 51): the fields of the public sign-up (/empezar)
// without password nor plan. The backend validates them with the rules of the sign-up and answers its
// own message (email that used its trial, temporary email, address taken), shown here as it comes.

import { useState } from 'react';
import { createBusiness } from '../../services/platformService.js';
import { slugify, slugifyWhileTyping } from '../../tenancy/tenant-slug.js';
import Button from '../ui/Button.jsx';
import CountrySelect from '../ui/CountrySelect.jsx';
import { CONTROL, Field, FormError, SaveButton } from '../admin/config/configParts.jsx';

const EMPTY = { businessName: '', slug: '', adminName: '', email: '', country: '' };

/** `onCreated(answer, email)` runs after a 201; `onCancel` closes the form. */
export default function NewBusinessForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const change = (key) => (event) => {
    const { value } = event.target;
    setForm((current) => {
      const next = { ...current, [key]: value };
      // The address follows the name until the owner edits it, as in the sign-up.
      if (key === 'businessName' && !slugTouched) next.slug = slugify(value);
      return next;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const email = form.email.trim();
    try {
      const answer = await createBusiness({
        businessName: form.businessName.trim(),
        slug: slugify(form.slug),
        adminName: form.adminName.trim(),
        email,
        country: form.country || undefined,
      });
      await onCreated(answer, email);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form aria-label="Agregar negocio" noValidate onSubmit={submit} className="mb-6 rounded-lg border border-border p-4">
      <h3 className="mb-3 text-lg font-bold">Agregar negocio</h3>
      <p className="mb-4 text-sm text-text-secondary">
        El admin recibe un correo para crear su contraseña. Sus 21 días de prueba Pro empiezan cuando la crea.
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field id="new-business-name" label="Nombre del negocio">
          <input id="new-business-name" className={CONTROL} value={form.businessName} onChange={change('businessName')} autoComplete="off" />
        </Field>
        <Field id="new-business-slug" label="Dirección del negocio">
          <input
            id="new-business-slug"
            className={CONTROL}
            value={form.slug}
            onChange={(event) => { setSlugTouched(true); setForm((current) => ({ ...current, slug: slugifyWhileTyping(event.target.value) })); }}
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-text-secondary">
            {form.slug ? `Sus clientes entrarán por /n/${form.slug}` : 'Letras minúsculas, números y guiones.'}
          </p>
        </Field>
        <Field id="new-business-admin" label="Nombre del admin">
          <input id="new-business-admin" className={CONTROL} value={form.adminName} onChange={change('adminName')} autoComplete="off" />
        </Field>
        <Field id="new-business-email" label="Correo del admin">
          <input id="new-business-email" type="email" className={CONTROL} value={form.email} onChange={change('email')} autoComplete="off" />
        </Field>
        <CountrySelect value={form.country} onChange={(country) => setForm((current) => ({ ...current, country }))} />
      </div>
      <FormError message={error} testId="owner-create-error" />
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="secondary" size="sm" disabled={saving} onClick={onCancel}>Cancelar</Button>
        <SaveButton saving={saving} testId="owner-create-submit">Crear negocio</SaveButton>
      </div>
    </form>
  );
}
