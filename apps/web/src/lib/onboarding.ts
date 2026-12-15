import type { IconName } from '../components/AppIcon.vue';

/** Bump when the guide changes enough that returning users should see it again. */
export const ONBOARDING_VERSION = 1;
export const ONBOARDING_KEY = 'focus.onboarding';

export type OnboardingStepId =
  | 'welcome'
  | 'timer'
  | 'blocklists'
  | 'tasks'
  | 'habits'
  | 'insights'
  | 'android'
  | 'settings';

export interface OnboardingStep {
  id: OnboardingStepId;
  /** Page the step explains; the guide offers a shortcut to it. */
  route?: 'timer' | 'blocklists' | 'tasks' | 'habits' | 'insights' | 'android' | 'settings';
  icon?: IconName;
}

const STEPS: readonly OnboardingStep[] = [
  { id: 'welcome' },
  { id: 'blocklists', route: 'blocklists', icon: 'blocklists' },
  { id: 'timer', route: 'timer', icon: 'timer' },
  { id: 'tasks', route: 'tasks', icon: 'tasks' },
  { id: 'habits', route: 'habits', icon: 'habits' },
  { id: 'insights', route: 'insights', icon: 'insights' },
  { id: 'android', route: 'android', icon: 'android' },
  { id: 'settings', route: 'settings', icon: 'settings' },
];

/** The Android step only makes sense inside the Android app, where app blocking exists. */
export function onboardingSteps(native: boolean): OnboardingStep[] {
  return STEPS.filter((step) => native || step.id !== 'android');
}

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem'>;

/** Storage can throw (private mode, blocked cookies); treat that as "not seen" rather than breaking startup. */
export function hasSeenOnboarding(storage: ReadStorage): boolean {
  try {
    return storage.getItem(ONBOARDING_KEY) === String(ONBOARDING_VERSION);
  } catch {
    return false;
  }
}

export function markOnboardingSeen(storage: WriteStorage): void {
  try {
    storage.setItem(ONBOARDING_KEY, String(ONBOARDING_VERSION));
  } catch {
    // Without storage the guide simply shows again next visit.
  }
}

export function clampStep(index: number, count: number): number {
  return Math.min(Math.max(0, index), Math.max(0, count - 1));
}
