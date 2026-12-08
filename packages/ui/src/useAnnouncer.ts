import { shallowRef } from 'vue';

const polite = shallowRef('');
const assertive = shallowRef('');

/** Shared live-region state; rendered once by LiveAnnouncer near the app root. */
export function useAnnouncer() {
  function announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    const target = priority === 'assertive' ? assertive : polite;
    // Clearing first makes screen readers re-read an identical message.
    target.value = '';
    setTimeout(() => {
      target.value = message;
    }, 50);
  }
  return { polite, assertive, announce };
}
