import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIENT_DISMISSED_KEY, resetInstallPrompt, startInstallListeners, useInstallPrompt } from './installPrompt.js';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1';
const DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const setUserAgent = (value) => Object.defineProperty(window.navigator, 'userAgent', { value, configurable: true });
const setStandalone = (matches) => {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query === '(display-mode: standalone)' ? matches : false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};
const installEvent = (outcome = 'accepted') => {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome });
  return event;
};

beforeEach(() => {
  localStorage.clear();
  resetInstallPrompt();
  setStandalone(false);
  setUserAgent(ANDROID);
  delete window.navigator.standalone;
  startInstallListeners(window);
});

afterEach(() => resetInstallPrompt());

describe('useInstallPrompt (spec 37)', () => {
  it('on Android it offers nothing until the browser says the app can be installed, then it can', () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.state).toBe('unavailable');
    act(() => { window.dispatchEvent(installEvent()); });
    expect(result.current.state).toBe('can-install');
  });

  it('keeps the native prompt for the button instead of showing it on its own', () => {
    renderHook(() => useInstallPrompt());
    const event = installEvent();
    act(() => { window.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();
  });

  it('install() shows the native prompt and, when the person accepts, the app counts as installed', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    const event = installEvent('accepted');
    act(() => { window.dispatchEvent(event); });
    await act(async () => { await result.current.install(); });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe('installed');
  });

  it('install() waits for the browser to offer it again when the person dismisses the native prompt (it can be used once)', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    act(() => { window.dispatchEvent(installEvent('dismissed')); });
    await act(async () => { await result.current.install(); });
    expect(result.current.state).toBe('unavailable');
    act(() => { window.dispatchEvent(installEvent()); });
    expect(result.current.state).toBe('can-install');
  });

  it('on iPhone it gives the guide of 3 steps, and tells Safari from another browser', () => {
    setUserAgent(IPHONE_SAFARI);
    const safari = renderHook(() => useInstallPrompt());
    expect(safari.result.current.state).toBe('ios-guide');
    expect(safari.result.current.needsSafari).toBe(false);

    setUserAgent(IPHONE_CHROME);
    const chrome = renderHook(() => useInstallPrompt());
    expect(chrome.result.current.state).toBe('ios-guide');
    expect(chrome.result.current.needsSafari).toBe(true);
  });

  it('offers nothing on a computer, even if the browser could install it', () => {
    setUserAgent(DESKTOP);
    const { result } = renderHook(() => useInstallPrompt());
    act(() => { window.dispatchEvent(installEvent()); });
    expect(result.current.state).toBe('unavailable');
  });

  it('is installed when the app opens in its own window (Android) or from the home screen (iPhone)', () => {
    setStandalone(true);
    expect(renderHook(() => useInstallPrompt()).result.current.state).toBe('installed');
    setStandalone(false);
    setUserAgent(IPHONE_SAFARI);
    window.navigator.standalone = true;
    expect(renderHook(() => useInstallPrompt()).result.current.state).toBe('installed');
  });

  it('is installed once the browser says so (appinstalled)', () => {
    const { result } = renderHook(() => useInstallPrompt());
    act(() => { window.dispatchEvent(installEvent()); });
    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(result.current.state).toBe('installed');
  });

  it('remembers on this phone that the card was closed, and never asks the entry of the menu to hide', () => {
    const { result } = renderHook(() => useInstallPrompt());
    act(() => { window.dispatchEvent(installEvent()); });
    expect(result.current.dismissed).toBe(false);
    act(() => { result.current.dismiss(); });
    expect(result.current.dismissed).toBe(true);
    expect(localStorage.getItem('install-prompt:dismissed')).toBe('1');
    expect(result.current.state).toBe('can-install');
    expect(renderHook(() => useInstallPrompt()).result.current.dismissed).toBe(true);
  });

  it('remembers the client card on its own key, so closing one invitation never hides the other (spec 50)', () => {
    const client = renderHook(() => useInstallPrompt({ dismissKey: CLIENT_DISMISSED_KEY })).result;
    const panel = renderHook(() => useInstallPrompt()).result;
    act(() => { client.current.dismiss(); });
    expect(localStorage.getItem('install-prompt:client:dismissed')).toBe('1');
    expect(localStorage.getItem('install-prompt:dismissed')).toBeNull();
    expect(client.current.dismissed).toBe(true);
    expect(panel.current.dismissed).toBe(false);
    act(() => { panel.current.dismiss(); });
    localStorage.removeItem('install-prompt:client:dismissed');
    expect(renderHook(() => useInstallPrompt({ dismissKey: CLIENT_DISMISSED_KEY })).result.current.dismissed).toBe(false);
  });

  it('does not break when localStorage is not available', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    const { result } = renderHook(() => useInstallPrompt());
    expect(() => act(() => { result.current.dismiss(); })).not.toThrow();
    spy.mockRestore();
  });
});
