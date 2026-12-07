import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './registerServiceWorker.js';

describe('registerServiceWorker (spec 37)', () => {
  it('registers the worker of the panel in production', async () => {
    const register = vi.fn().mockResolvedValue({});
    await registerServiceWorker({ production: true, serviceWorker: { register } });
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('does not register it in development: a worker there hides the changes of the code', async () => {
    const register = vi.fn();
    await registerServiceWorker({ production: false, serviceWorker: { register } });
    expect(register).not.toHaveBeenCalled();
  });

  it('does nothing in a browser without service workers', async () => {
    await expect(registerServiceWorker({ production: true, serviceWorker: undefined })).resolves.toBeUndefined();
  });

  it('never breaks the panel when the registration fails', async () => {
    const register = vi.fn().mockRejectedValue(new Error('blocked'));
    await expect(registerServiceWorker({ production: true, serviceWorker: { register } })).resolves.toBeUndefined();
  });
});
