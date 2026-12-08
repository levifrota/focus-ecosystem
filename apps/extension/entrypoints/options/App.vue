<script setup lang="ts">
import { onScopeDispose } from 'vue';
import { useI18n } from 'vue-i18n';
import { PreferencesPanel, usePreferencesStore } from '@focus/ui';
import { useProfilePreferences } from '../../lib/bootstrap';
import { send, useExtensionState } from '../../lib/useExtensionState';

const { t } = useI18n();
const state = useExtensionState();
const preferences = usePreferencesStore();
useProfilePreferences(state);

// Preferences are shared across devices through the profile, which only the background worker can write.
const stop = preferences.onLocalChange((prefs) => {
  if (state.value.signedIn) void send({ type: 'save-preferences', preferences: prefs });
});
onScopeDispose(stop);
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-6">
    <h1 class="mb-4 text-3xl font-bold">{{ t('settings.title') }}</h1>
    <PreferencesPanel />
  </main>
</template>
