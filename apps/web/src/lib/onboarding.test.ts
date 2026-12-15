import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_KEY,
  ONBOARDING_VERSION,
  clampStep,
  hasSeenOnboarding,
  markOnboardingSeen,
  onboardingSteps,
} from './onboarding';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

describe('onboardingSteps', () => {
  it('starts with a welcome and ends with settings', () => {
    const steps = onboardingSteps(false);
    expect(steps[0]?.id).toBe('welcome');
    expect(steps.at(-1)?.id).toBe('settings');
  });

  it('teaches blocklists before the timer that depends on them', () => {
    const ids = onboardingSteps(false).map((s) => s.id);
    expect(ids.indexOf('blocklists')).toBeLessThan(ids.indexOf('timer'));
  });

  it('only includes the Android step inside the Android app', () => {
    expect(onboardingSteps(false).some((s) => s.id === 'android')).toBe(false);
    expect(onboardingSteps(true).some((s) => s.id === 'android')).toBe(true);
  });
});

describe('onboarding storage', () => {
  it('is unseen until marked, then seen', () => {
    const storage = memoryStorage();
    expect(hasSeenOnboarding(storage)).toBe(false);
    markOnboardingSeen(storage);
    expect(hasSeenOnboarding(storage)).toBe(true);
  });

  it('shows the guide again when its version changes', () => {
    const storage = memoryStorage();
    storage.setItem(ONBOARDING_KEY, String(ONBOARDING_VERSION - 1));
    expect(hasSeenOnboarding(storage)).toBe(false);
  });

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(hasSeenOnboarding(broken)).toBe(false);
    expect(() => markOnboardingSeen(broken)).not.toThrow();
  });
});

describe('clampStep', () => {
  it('keeps the index inside the list', () => {
    expect(clampStep(-1, 5)).toBe(0);
    expect(clampStep(2, 5)).toBe(2);
    expect(clampStep(9, 5)).toBe(4);
    expect(clampStep(3, 0)).toBe(0);
  });
});
