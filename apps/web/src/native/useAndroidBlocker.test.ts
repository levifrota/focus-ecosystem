import { beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

const plugin = vi.hoisted(() => ({
  getPermissionStatus: vi.fn(),
  requestPermission: vi.fn().mockResolvedValue(undefined),
  startEnforcement: vi.fn().mockResolvedValue(undefined),
  stopEnforcement: vi.fn().mockResolvedValue(undefined),
  getStatus: vi.fn(),
}));
vi.mock('@focus/capacitor-focus-blocker', () => ({ FocusBlocker: plugin }));

import { canEnforce, useAndroidBlocker } from './useAndroidBlocker';

const permissions = (over = {}) => ({
  accessibility: false,
  usageAccess: false,
  overlay: false,
  notifications: false,
  batteryOptimization: false,
  ...over,
});
const status = (over = {}) => ({ running: false, accessibilityConnected: false, signedIn: true, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  plugin.getPermissionStatus.mockResolvedValue(permissions());
  plugin.getStatus.mockResolvedValue(status());
});

describe('canEnforce', () => {
  it('needs the accessibility service or usage access, plus the overlay to show the block screen', () => {
    expect(canEnforce(permissions())).toBe(false);
    expect(canEnforce(permissions({ accessibility: true }))).toBe(false);
    expect(canEnforce(permissions({ overlay: true }))).toBe(false);
    expect(canEnforce(permissions({ accessibility: true, overlay: true }))).toBe(true);
    expect(canEnforce(permissions({ usageAccess: true, overlay: true }))).toBe(true);
  });
});

describe('useAndroidBlocker', () => {
  it('loads permissions and status on refresh', async () => {
    plugin.getPermissionStatus.mockResolvedValue(permissions({ accessibility: true, overlay: true }));
    plugin.getStatus.mockResolvedValue(status({ running: true }));
    const scope = effectScope();
    const blocker = scope.run(() => useAndroidBlocker())!;
    await blocker.refresh();
    expect(blocker.permissions.value.accessibility).toBe(true);
    expect(blocker.enabled.value).toBe(true);
    expect(blocker.ready.value).toBe(true);
    scope.stop();
  });

  it('reports whether the phone has its own account session for live sessions', async () => {
    const scope = effectScope();
    const blocker = scope.run(() => useAndroidBlocker())!;
    plugin.getStatus.mockResolvedValue(status({ signedIn: false }));
    await blocker.refresh();
    expect(blocker.nativeSignedIn.value).toBe(false);
    plugin.getStatus.mockResolvedValue(status({ signedIn: true }));
    await blocker.refresh();
    expect(blocker.nativeSignedIn.value).toBe(true);
    scope.stop();
  });

  it('refuses to start enforcement until the required access is granted', async () => {
    const scope = effectScope();
    const blocker = scope.run(() => useAndroidBlocker())!;
    await blocker.refresh();
    expect(await blocker.enable()).toBe(false);
    expect(plugin.startEnforcement).not.toHaveBeenCalled();

    plugin.getPermissionStatus.mockResolvedValue(permissions({ accessibility: true, overlay: true }));
    await blocker.refresh();
    expect(await blocker.enable()).toBe(true);
    expect(plugin.startEnforcement).toHaveBeenCalledOnce();
    scope.stop();
  });

  it('opens the matching settings screen and stops enforcement on request', async () => {
    const scope = effectScope();
    const blocker = scope.run(() => useAndroidBlocker())!;
    await blocker.request('overlay');
    expect(plugin.requestPermission).toHaveBeenCalledWith({ kind: 'overlay' });
    await blocker.disable();
    expect(plugin.stopEnforcement).toHaveBeenCalledOnce();
    scope.stop();
  });
});
