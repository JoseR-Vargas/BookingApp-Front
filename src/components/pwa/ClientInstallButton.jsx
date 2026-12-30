// Fixed entry "Instalar app" of the public pages of a business (spec 50). Only on a phone and only while the
// app is not installed; unlike the card it stays after the card was closed, so the offer is never lost.

import Button from '../ui/Button.jsx';
import InstallAppGuide from './InstallAppGuide.jsx';
import { CLIENT_GUIDE_TITLE, useClientInstall } from './useClientInstall.js';

export default function ClientInstallButton({ className = '', size = 'sm' }) {
  const { offered, start, needsSafari, guideOpen, closeGuide } = useClientInstall();
  if (!offered) return null;

  return (
    <>
      <Button size={size} variant="secondary" className={className} onClick={start}>
        <i aria-hidden="true" className="fas fa-mobile-screen-button mr-2" />
        Instalar app
      </Button>
      <InstallAppGuide open={guideOpen} onClose={closeGuide} needsSafari={needsSafari} title={CLIENT_GUIDE_TITLE} />
    </>
  );
}
