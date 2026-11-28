import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import PasswordInput from './PasswordInput.jsx';

const renderField = (props = {}) => render(
  <div>
    <label htmlFor="pw">Contraseña</label>
    <PasswordInput id="pw" name="pw" defaultValue="secreto-123" {...props} />
  </div>,
);

describe('PasswordInput', () => {
  it('hides what is typed until the person asks to see it', () => {
    renderField();
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
  });

  it('shows the password with the button and hides it again', async () => {
    const actor = userEvent.setup();
    renderField();

    await actor.click(screen.getByRole('button', { name: 'Mostrar texto' }));
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('secreto-123');
    expect(screen.getByRole('button', { name: 'Ocultar texto' })).toHaveAttribute('aria-pressed', 'true');

    await actor.click(screen.getByRole('button', { name: 'Ocultar texto' }));
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
  });

  it('keeps what the person typed when it toggles', async () => {
    const actor = userEvent.setup();
    renderField({ defaultValue: '' });

    await actor.type(screen.getByLabelText('Contraseña'), 'abc123');
    await actor.click(screen.getByRole('button', { name: 'Mostrar texto' }));

    expect(screen.getByLabelText('Contraseña')).toHaveValue('abc123');
  });

  it('never submits the form: the button is not a submit button', async () => {
    const actor = userEvent.setup();
    let submitted = false;
    render(
      <form onSubmit={(event) => { event.preventDefault(); submitted = true; }}>
        <PasswordInput id="pw" name="pw" />
      </form>,
    );

    await actor.click(screen.getByRole('button', { name: 'Mostrar texto' }));
    expect(submitted).toBe(false);
  });

  it('does not take the label of the field: it is found by its own name', () => {
    renderField();
    // `getByLabelText(/Contraseña/)` must find only the input, as the forms and the e2e do.
    expect(screen.getAllByLabelText(/Contraseña/)).toHaveLength(1);
  });

  it('passes the attributes of the input through', () => {
    renderField({ autoComplete: 'new-password', required: true, placeholder: 'Mínimo 10' });
    const input = screen.getByLabelText('Contraseña');
    expect(input).toHaveAttribute('autocomplete', 'new-password');
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('placeholder', 'Mínimo 10');
  });
});
