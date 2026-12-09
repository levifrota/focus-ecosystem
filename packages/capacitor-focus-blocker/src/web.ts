import { WebPlugin } from '@capacitor/core';
import type {
  EnforcementStatus,
  FocusBlockerPlugin,
  InstalledApp,
  PackageList,
  PermissionStatus,
} from './definitions';

/** Browsers cannot block apps; every call reports "nothing available" so the UI can hide the feature. */
export class FocusBlockerWeb extends WebPlugin implements FocusBlockerPlugin {
  async getPermissionStatus(): Promise<PermissionStatus> {
    return {
      usageAccess: false,
      accessibility: false,
      overlay: false,
      notifications: false,
      batteryOptimization: false,
    };
  }
  async requestPermission(): Promise<void> {}
  async listInstalledApps(): Promise<{ apps: InstalledApp[] }> {
    return { apps: [] };
  }
  async getMindfulApps(): Promise<PackageList> {
    return { packages: [] };
  }
  async setMindfulApps(): Promise<void> {}
  async getLockAllowedApps(): Promise<PackageList> {
    return { packages: [] };
  }
  async setLockAllowedApps(): Promise<void> {}
  async setUiConfig(): Promise<void> {}
  async startEnforcement(): Promise<void> {}
  async stopEnforcement(): Promise<void> {}
  async getStatus(): Promise<EnforcementStatus> {
    return { running: false, accessibilityConnected: false, signedIn: false };
  }
}
