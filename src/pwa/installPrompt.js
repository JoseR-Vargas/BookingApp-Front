// ===== INSTALAR LA APP (spec 37) =====
// What the panel needs to offer the installation of the app on a phone. Android (Chrome) announces it with
// `beforeinstallprompt`, which fires early and only once: it is listened to from the start of the page and kept
// here until a button asks for it. iPhone has no such event: the person adds the app by hand, and the panel
// shows a guide. A computer, and an app that already runs on its own, get nothing.

import { useSyncExternalStore } from 'react';

/** The card of the panel was closed on this phone (spec 37). */
export const PANEL_DISMISSED_KEY = 'install-prompt:dismissed';
/** The card of the client app was closed on this phone (spec 50): its own key, so one never hides the other. */
export const CLIENT_DISMISSED_KEY = 'install-prompt:client:dismissed';

let deferred = null;
let installed = false;
const listeners = new Set();
let version = 0;
let attachedTo = null;
let cleanup = () => undefined;

const emit = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

const standalone = () =>
  (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches)
  || window.navigator.standalone === true;

const userAgent = () => window.navigator.userAgent || '';
const isIos = () => /iPhone|iPad|iPod/.test(userAgent());
const isAndroid = () => /Android/.test(userAgent());
/** Chrome, Firefox and Edge on iPhone are not Safari: they can add to the home screen, but the guide differs. */
const needsSafari = () => /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent());

/** `installed` | `can-install` (Android) | `ios-guide` | `unavailable` (computer, or not offered yet). */
function currentState() {
  if (installed || standalone()) return 'installed';
  if (isIos()) return 'ios-guide';
  if (isAndroid() && deferred) return 'can-install';
  return 'unavailable';
}

const readDismissed = (key) => {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

/** Starts listening for the browser. Call it once, when the page loads. */
export function startInstallListeners(target = window) {
  if (attachedTo === target) return;
  cleanup();
  const onPrompt = (event) => {
    // The browser would show its own banner at a moment of its choosing: it is kept for the button.
    event.preventDefault();
    deferred = event;
    emit();
  };
  const onInstalled = () => {
    installed = true;
    deferred = null;
    emit();
  };
  target.addEventListener('beforeinstallprompt', onPrompt);
  target.addEventListener('appinstalled', onInstalled);
  attachedTo = target;
  cleanup = () => {
    target.removeEventListener('beforeinstallprompt', onPrompt);
    target.removeEventListener('appinstalled', onInstalled);
    attachedTo = null;
  };
}

/** For the tests: forgets what was heard and stops listening. */
export function resetInstallPrompt() {
  cleanup();
  deferred = null;
  installed = false;
  emit();
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const install = async () => {
  if (!deferred) return;
  const event = deferred;
  // The native prompt can be used once: whatever the person answers, the next offer comes from the browser.
  deferred = null;
  emit();
  await event.prompt();
  const choice = await event.userChoice;
  if (choice && choice.outcome === 'accepted') {
    installed = true;
    emit();
  }
};

const dismissOn = (key) => {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Without storage the card comes back next time: nothing to break.
  }
  emit();
};

/** `dismissKey` names the card that is closed: the one of the panel unless told otherwise (spec 50). */
export function useInstallPrompt({ dismissKey = PANEL_DISMISSED_KEY } = {}) {
  // `version` changes with every emit, so the snapshot changes and React renders again.
  useSyncExternalStore(subscribe, () => version);
  return {
    state: currentState(),
    needsSafari: isIos() && needsSafari(),
    dismissed: readDismissed(dismissKey),
    install,
    dismiss: () => dismissOn(dismissKey),
  };
}
