// "Usuarios" tab (spec 20): the accounts of the business. Only the owner reaches it (the whole
// configuration is owner-only). The backend keeps at least one active owner and answers 409 otherwise.

import { useCallback, useEffect, useState } from 'react';
import {
  changeUserRole,
  createUser,
  deactivateUser,
  listUsers,
  rotateUserPassword,
} from '../../../services/adminService.js';
import { toast } from '../../../ui/toast.js';
import Button from '../../ui/Button.jsx';
import PasswordInput from '../../ui/PasswordInput.jsx';
import Select from '../../ui/Select.jsx';
import { LABEL_CLASSES, SELECT_NATIVE_CLASSES, SELECT_TOGGLE_CLASSES } from '../../ui/controls.js';
import Spinner from '../../ui/Spinner.jsx';
import Card from '../Card.jsx';
import {
  TABLE, TABLE_SCROLL, TABLE_WRAPPER, TBODY, TD, TD_ACTIONS, TD_FIRST, TH, TH_END, TH_START, TR,
} from '../tableStyles.js';
import { ActiveBadge, CONTROL, Field, FormError, SaveButton } from './configParts.jsx';

const ROLES = [
  { value: 'owner', label: 'Dueño' },
  { value: 'staff', label: 'Personal' },
  { value: 'viewer', label: 'Solo lectura' },
];
// Two roles are offered: owner and staff. An account that already had the old read-only role keeps it
// (and shows it) until its owner changes it, but nobody else can be given it.
const OFFERED_ROLES = ROLES.filter((role) => role.value !== 'viewer');
const rolesFor = (current) => (current === 'viewer' ? ROLES : OFFERED_ROLES);
const roleLabel = (value) => ROLES.find((role) => role.value === value)?.label || value;
const EMPTY_FORM = { name: '', email: '', password: '', role: 'staff' };

function NewUserForm({ onSaved, onCancel }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const bind = (key) => ({
    value: form[key],
    onChange: (event) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await createUser({ ...form, name: form.name.trim(), email: form.email.trim() });
      toast.success('Usuario creado');
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <div className="mb-6">
      <Card title="Nuevo usuario">
        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field id="user-name" label="Nombre">
              <input id="user-name" data-testid="user-name-input" type="text" className={CONTROL} {...bind('name')} />
            </Field>
            <Field id="user-email" label="Correo">
              <input id="user-email" data-testid="user-email-input" type="email" autoComplete="off" className={CONTROL} {...bind('email')} />
            </Field>
            <Field id="user-password" label="Contraseña (mínimo 10 caracteres)">
              <PasswordInput id="user-password" data-testid="user-password-input" autoComplete="new-password" className={CONTROL} {...bind('password')} />
            </Field>
            <div>
              {/* The select of the design system (Preline): it has no id to point a <label> at, it carries its own name. */}
              <span className={LABEL_CLASSES}>Rol</span>
              <Select
                ariaLabel="Rol del usuario"
                placeholder="Elige un rol"
                toggleClassName={SELECT_TOGGLE_CLASSES}
                nativeClassName={SELECT_NATIVE_CLASSES}
                plainOptions
                options={OFFERED_ROLES}
                value={form.role}
                onChange={(role) => setForm((current) => ({ ...current, role: role || current.role }))}
              />
            </div>
          </div>
          <FormError message={error} testId="user-error" />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" disabled={saving} onClick={onCancel}>Cancelar</Button>
            <SaveButton saving={saving} testId="user-save">Crear usuario</SaveButton>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function UsersTab() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await listUsers());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // One handler for the three row actions: a failure (such as "the last owner") is shown, never swallowed.
  const act = async (action, success) => {
    try {
      await action();
      toast.success(success);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const rotate = (user) => {
    const password = window.prompt(`Nueva contraseña para ${user.email} (mínimo 10 caracteres)`);
    if (password) act(() => rotateUserPassword(user.id, password), 'Contraseña actualizada');
  };

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 py-12 text-center text-text-secondary">
        <p>{error}</p>
        <Button size="sm" onClick={load}>Reintentar</Button>
      </div>
    );
  }
  if (!users) {
    return (
      <div className="flex items-center justify-center gap-3 py-12 text-text-secondary">
        <Spinner />
        <span>Cargando usuarios...</span>
      </div>
    );
  }

  return (
    <div>
      {creating ? (
        <NewUserForm onCancel={() => setCreating(false)} onSaved={() => { setCreating(false); load(); }} />
      ) : (
        <div className="mb-4 flex justify-end">
          <Button size="sm" onClick={() => setCreating(true)}>Nuevo usuario</Button>
        </div>
      )}
      <div className={TABLE_WRAPPER}>
        <div className={TABLE_SCROLL}>
          <table className={TABLE} data-testid="users-table">
            <thead>
              <tr>
                <th className={TH_START}>Nombre</th>
                <th className={TH}>Correo</th>
                <th className={TH}>Rol</th>
                <th className={TH}>Estado</th>
                <th className={TH_END}>Acciones</th>
              </tr>
            </thead>
            <tbody className={TBODY}>
              {users.map((user) => (
                <tr key={user.id} className={TR} data-testid={`user-row-${user.id}`}>
                  <td className={TD_FIRST}>{user.name}</td>
                  <td className={TD}>{user.email}</td>
                  <td className={`${TD} min-w-48`}>
                    {user.active ? (
                      <Select
                        ariaLabel={`Rol de ${user.email}`}
                        placeholder="Elige un rol"
                        toggleClassName={SELECT_TOGGLE_CLASSES}
                        nativeClassName={SELECT_NATIVE_CLASSES}
                        // The list opens over the page: the table scrolls and would clip it.
                        dropdownScope="window"
                        plainOptions
                        options={rolesFor(user.role)}
                        value={user.role}
                        onChange={(role) => {
                          if (role && role !== user.role) act(() => changeUserRole(user.id, role), 'Rol actualizado');
                        }}
                      />
                    ) : (
                      // A deactivated account keeps its role but cannot be edited.
                      <span className="text-text-secondary">{roleLabel(user.role)}</span>
                    )}
                  </td>
                  <td className={TD}><ActiveBadge active={user.active} /></td>
                  <td className={TD_ACTIONS}>
                    {user.active && (
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" onClick={() => rotate(user)}>Cambiar contraseña</Button>
                        <Button variant="secondary" size="sm" onClick={() => act(() => deactivateUser(user.id), 'Usuario desactivado')}>
                          Desactivar
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-sm text-text-secondary">Rol actual de cada cuenta: {users.map((user) => roleLabel(user.role)).join(', ')}.</p>
    </div>
  );
}
