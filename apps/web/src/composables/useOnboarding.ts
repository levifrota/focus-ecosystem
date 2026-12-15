import { shallowRef } from 'vue';
import { hasSeenOnboarding, markOnboardingSeen } from '../lib/onboarding';

// Shared on purpose: the guide is mounted once in App.vue and reopened from Settings.
const open = shallowRef(false);

export function useOnboarding() {
  return {
    open,
    show: () => {
      open.value = true;
    },
    /** First sign-in on this device: open the guide unless it was already completed or skipped. */
    showIfNew: () => {
      if (!hasSeenOnboarding(localStorage)) open.value = true;
    },
    finish: () => {
      markOnboardingSeen(localStorage);
      open.value = false;
    },
  };
}
