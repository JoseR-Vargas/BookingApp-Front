// Card that invites to install the app on the phone (spec 37). Only on a phone, only while the app is not
// installed, and it can be closed for good on that phone. The same offer lives in the menu of the user.

import { useInstallPrompt } from '../../pwa/installPrompt.js';
import Button from '../ui/Button.jsx';

export default function InstallAppCard({ onGuide }) {
  const { state, dismissed, install, dismiss } = useInstallPrompt();
  if ((state !== 'can-install' && state !== 'ios-guide') || dismissed) return null;

  return (
    <div data-testid="install-app-card" className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-accent-muted p-4 text-sm">
      <i aria-hidden="true" className="fas fa-mobile-screen-button text-xl text-accent" />
      <div className="min-w-48 flex-1">
        <p className="font-semibold">Instala BookingApp en tu celular</p>
        <p className="text-text-secondary">Ábrela como una app, con el logo de tu negocio, y mira las reservas nuevas en el ícono.</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={state === 'can-install' ? install : onGuide}>
          {state === 'can-install' ? 'Instalar' : 'Cómo instalarla'}
        </Button>
        <Button size="sm" variant="secondary" onClick={dismiss}>Ahora no</Button>
      </div>
    </div>
  );
}
