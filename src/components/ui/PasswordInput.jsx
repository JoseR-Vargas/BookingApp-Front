// A password field with a button that shows what was typed (the sign-up asks the owner to invent a
// password and a typo cannot be seen otherwise). It renders the same input the forms already used,
// so the label, the id and the autocomplete keep working: it only adds the button.

import { useState } from 'react';
import { CONTROL_CLASSES } from './controls.js';

/**
 * @param {{ className?: string } & React.InputHTMLAttributes<HTMLInputElement>} props every
 *   attribute of an input; `type` is decided here.
 */
export default function PasswordInput({ className = CONTROL_CLASSES, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const label = visible ? 'Ocultar texto' : 'Mostrar texto';

  return (
    <div className="relative">
      <input
        {...inputProps}
        type={visible ? 'text' : 'password'}
        // Room for the button, whatever padding the form gave the input.
        className={`${className} pr-11`}
      />
      <button
        type="button"
        aria-label={label}
        aria-pressed={visible}
        title={label}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-md text-text-secondary transition-colors duration-150 ease-[ease] hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent touch:min-h-11"
      >
        <i aria-hidden="true" className={`fas ${visible ? 'fa-eye-slash' : 'fa-eye'}`} />
      </button>
    </div>
  );
}
