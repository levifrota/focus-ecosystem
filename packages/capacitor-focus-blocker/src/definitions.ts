export type PermissionKind =
  | 'usageAccess'
  | 'accessibility'
  | 'overlay'
  | 'notifications'
  | 'batteryOptimization'
  | 'appInfo';

export interface PermissionStatus {
  /** Fallback foreground-app detection when the accessibility service is off. */
  usageAccess: boolean;
  /** Primary, instant foreground-app detection. */
  accessibility: boolean;
  /** Lets the block screen open over other apps. */
  overlay: boolean;
  notifications: boolean;
  /** True when the app is exempt from battery optimization (keeps enforcement alive on aggressive OEMs). */
  batteryOptimization: boolean;
}

export interface InstalledApp {
  packageName: string;
  label: string;
}

export interface NativeTheme {
  surface: string;
  onSurface: string;
  onSurfaceMuted: string;
  accent: string;
  onAccent: string;
  border: string;
}

/** Strings, colors and text size pushed to the native block screen so it matches the web app's settings. */
export interface UiConfig {
  strings: Record<string, string>;
  theme: NativeTheme;
  /** Multiplier on top of the system font scale (1 = default). */
  fontScale: number;
}

export interface EnforcementStatus {
  /** The foreground service is running. */
  running: boolean;
  /** The accessibility service is connected. */
  accessibilityConnected: boolean;
  /** A Firebase session exists on the native side, so the live session listener can run. */
  signedIn: boolean;
}

export interface PackageList {
  packages: string[];
}

export interface FocusBlockerPlugin {
  getPermissionStatus(): Promise<PermissionStatus>;
  /** Opens the matching system settings screen; the user grants the access there. */
  requestPermission(options: { kind: PermissionKind }): Promise<void>;
  listInstalledApps(): Promise<{ apps: InstalledApp[] }>;
  /** Apps that always get a mindful pause, even outside a focus session. */
  getMindfulApps(): Promise<PackageList>;
  setMindfulApps(options: PackageList): Promise<void>;
  /** Extra apps left usable during a full-phone lock, on top of calls, messages and the clock. */
  getLockAllowedApps(): Promise<PackageList>;
  setLockAllowedApps(options: PackageList): Promise<void>;
  setUiConfig(config: UiConfig): Promise<void>;
  /** Starts the foreground service that follows the shared session and blocks apps. */
  startEnforcement(): Promise<void>;
  stopEnforcement(): Promise<void>;
  getStatus(): Promise<EnforcementStatus>;
}
