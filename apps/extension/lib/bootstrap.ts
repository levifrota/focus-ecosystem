import { createApp, watch, type Component, type Ref } from 'vue';
import { createPinia } from 'pinia';
import { createAppI18n } from '@focus/i18n';
import { usePreferencesStore } from '@focus/ui';
import type { ExtensionState } from './messages';
import './style.css';

export function mountApp(root: Component): void {
  const app = createApp(root);
  app.use(createPinia());

  const preferences = usePreferencesStore();
  const i18n = createAppI18n(preferences.prefs.locale);
  watch(
    () => preferences.prefs.locale,
    (locale) => {
      i18n.global.locale.value = locale;
    },
  );

  app.use(i18n);
  app.mount('#app');
}

/** Applies the preferences stored in the user's profile (published by the background worker). */
export function useProfilePreferences(state: Readonly<Ref<ExtensionState>>): void {
  const preferences = usePreferencesStore();
  watch(
    () => state.value.profile,
    (profile) => {
      if (profile) preferences.hydrate(profile);
    },
    { immediate: true },
  );
}
