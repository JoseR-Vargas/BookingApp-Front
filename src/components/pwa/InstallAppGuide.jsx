// Guide of 3 steps to add the app to the home screen of an iPhone (spec 37): Safari has no install button.

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import Button from '../ui/Button.jsx';

const STEPS = [
  { icon: 'fa-arrow-up-from-bracket', text: 'Toca el botón Compartir, el cuadrado con una flecha hacia arriba, en la barra de Safari.' },
  { icon: 'fa-square-plus', text: 'Baja en la lista y toca Añadir a pantalla de inicio.' },
  { icon: 'fa-circle-check', text: 'Toca Añadir, arriba a la derecha. El ícono de tu negocio aparece junto a tus otras apps.' },
];

// `title` lets the client app (spec 50) speak of its own app instead of BookingApp.
export default function InstallAppGuide({ open, onClose, needsSafari, title = 'Instala BookingApp en tu iPhone' }) {
  return (
    <Dialog open={open} role="alertdialog" onClose={onClose} className="relative z-1055">
      <DialogBackdrop className="fixed inset-0 bg-black/50" />
      <div className="fixed inset-0 flex items-center justify-center overflow-y-auto p-4">
        <DialogPanel className="w-full max-w-md rounded-xl border border-overlay-line bg-overlay text-foreground shadow-xl">
          <div className="border-b border-overlay-header px-4 py-3">
            <DialogTitle as="h3" className="font-bold text-foreground">{title}</DialogTitle>
          </div>
          <div className="p-4 text-sm">
            {needsSafari && (
              <p className="mb-3 rounded-lg border border-border bg-accent-muted p-3">
                Abre esta dirección en Safari: desde otro navegador los pasos cambian.
              </p>
            )}
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {STEPS.map((step, index) => (
                <li key={step.icon} className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-muted text-accent">
                    <i aria-hidden="true" className={`fas ${step.icon}`} />
                  </span>
                  <span><strong>{index + 1}.</strong> {step.text}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex justify-end border-t border-overlay-footer px-4 py-3">
            <Button size="xs" data-autofocus onClick={onClose}>Entendido</Button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
