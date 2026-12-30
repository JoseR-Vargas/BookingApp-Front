// What the two invitations of the client app share (spec 50): whether there is something to offer, and the
// action of its button. Android opens the native install; iPhone opens the guide of 3 steps.

import { useState } from 'react';
import { CLIENT_DISMISSED_KEY, useInstallPrompt } from '../../pwa/installPrompt.js';
import { currentTenantSlug } from '../../tenancy/tenant-resolver.js';

export const CLIENT_GUIDE_TITLE = 'Instala la app en tu iPhone';

export function useClientInstall() {
  const prompt = useInstallPrompt({ dismissKey: CLIENT_DISMISSED_KEY });
  const [guideOpen, setGuideOpen] = useState(false);
  // Only a business (/n/<slug>) has a client app: a page with no business offers nothing.
  const offered = Boolean(currentTenantSlug()) && (prompt.state === 'can-install' || prompt.state === 'ios-guide');
  const start = () => (prompt.state === 'can-install' ? prompt.install() : setGuideOpen(true));
  return { ...prompt, offered, start, guideOpen, closeGuide: () => setGuideOpen(false) };
}
