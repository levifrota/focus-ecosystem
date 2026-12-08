import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  applyPreferences,
  parsePreferences,
  readStoredPreferences,
  storePreferences,
  type Preferences,
} from './preferences';

export const usePreferencesStore = defineStore('preferences', () => {
  const prefs = ref<Preferences>(readStoredPreferences(localStorage));
  const listeners = new Set<(prefs: Preferences) => void>();

  function commit(next: Preferences): void {
    prefs.value = next;
    applyPreferences(document.documentElement, next);
    storePreferences(localStorage, next);
  }
  commit(prefs.value);

  function update(patch: Partial<Preferences>): void {
    commit(parsePreferences({ ...prefs.value, ...patch }));
    listeners.forEach((listener) => listener(prefs.value));
  }

  /** Applies preferences that came from the user's profile; deliberately does not notify listeners. */
  function hydrate(remote: unknown): void {
    const patch = typeof remote === 'object' && remote !== null ? remote : {};
    commit(parsePreferences({ ...prefs.value, ...patch }));
  }

  function onLocalChange(listener: (prefs: Preferences) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { prefs, update, hydrate, onLocalChange };
});
