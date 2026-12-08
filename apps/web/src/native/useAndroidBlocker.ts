import { FocusBlocker, type PermissionKind, type PermissionStatus } from '@focus/capacitor-focus-blocker';
import { computed, onScopeDispose, shallowRef } from 'vue';

const NONE: PermissionStatus = {
  usageAccess: false,
  accessibility: false,
  overlay: false,
  notifications: false,
  batteryOptimization: false,
};

/** One way to see apps (accessibility or usage access) and a way to cover them (overlay) are the minimum. */
export function canEnforce(p: PermissionStatus): boolean {
  return (p.accessibility || p.usageAccess) && p.overlay;
}

export function useAndroidBlocker() {
  const permissions = shallowRef<PermissionStatus>(NONE);
  const running = shallowRef(false);
  const nativeSignedIn = shallowRef(false);
  const ready = shallowRef(false);

  async function refresh(): Promise<void> {
    const [granted, status] = await Promise.all([FocusBlocker.getPermissionStatus(), FocusBlocker.getStatus()]);
    permissions.value = granted;
    running.value = status.running;
    nativeSignedIn.value = status.signedIn;
    ready.value = true;
  }

  // The user grants access in system settings and returns, so re-read whenever the app is visible again.
  const onVisible = () => {
    if (document.visibilityState === 'visible') void refresh();
  };
  document.addEventListener('visibilitychange', onVisible);
  onScopeDispose(() => document.removeEventListener('visibilitychange', onVisible));

  async function request(kind: PermissionKind): Promise<void> {
    await FocusBlocker.requestPermission({ kind });
  }

  async function enable(): Promise<boolean> {
    if (!canEnforce(permissions.value)) return false;
    await FocusBlocker.startEnforcement();
    await refresh();
    return true;
  }

  async function disable(): Promise<void> {
    await FocusBlocker.stopEnforcement();
    await refresh();
  }

  return {
    permissions,
    ready,
    nativeSignedIn,
    enabled: computed(() => running.value),
    canEnable: computed(() => canEnforce(permissions.value)),
    refresh,
    request,
    enable,
    disable,
  };
}
