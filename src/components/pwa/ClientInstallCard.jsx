// Card that invites the client to install the app of the business right after booking (spec 50): the moment
// the client knows they will come back. Only on a phone, only while the app is not installed, and it can be
// closed for good on that phone. Its colors are the ones of the brand: the client installs the business app.

import { useBranding } from '../../state/brandingState.jsx';
import Button from '../ui/Button.jsx';
import InstallAppGuide from './InstallAppGuide.jsx';
import { CLIENT_GUIDE_TITLE, useClientInstall } from './useClientInstall.js';

export default function ClientInstallCard() {
  const { businessName } = useBranding();
  const { offered, dismissed, dismiss, start, needsSafari, guideOpen, closeGuide } = useClientInstall();
  if (!offered || dismissed) return null;

  const title = businessName
    ? `Instala la app de ${businessName} para reservar más rápido`
    : 'Instala la app para reservar más rápido';

  return (
    <div data-testid="client-install-card" className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-accent-muted p-4 text-left text-sm cq-compact:mb-3 cq-compact:p-3">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <i className="fas fa-mobile-screen-button" />
      </span>
      <p className="m-0 min-w-40 flex-1 font-semibold text-text-primary">{title}</p>
      <div className="flex w-full gap-2 sm:w-auto">
        <Button size="sm" className="flex-1 sm:flex-none" onClick={start}>Instalar app</Button>
        <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" onClick={dismiss}>Ahora no</Button>
      </div>
      <InstallAppGuide open={guideOpen} onClose={closeGuide} needsSafari={needsSafari} title={CLIENT_GUIDE_TITLE} />
    </div>
  );
}
