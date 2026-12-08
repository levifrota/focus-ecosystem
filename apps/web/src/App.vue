<script setup lang="ts">
import { computed, watch, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, RouterView } from 'vue-router';
import { FocusBlocker } from '@focus/capacitor-focus-blocker';
import { LiveAnnouncer, useAnnouncer, usePreferencesStore, useTimerAnnouncements } from '@focus/ui';
import { useAuthStore } from './stores/auth';
import { useFocusStore } from './stores/focus';
import { useProfileSync } from './composables/useProfileSync';
import { buildUiConfig } from './native/uiConfig';
import { isNative } from './native/platform';

const { t } = useI18n();
const auth = useAuthStore();
const focus = useFocusStore();
const preferences = usePreferencesStore();
const { announce } = useAnnouncer();

useProfileSync();

useTimerAnnouncements({
  session: computed(() => focus.session),
  loaded: computed(() => focus.loaded),
  remainingMs: computed(() => focus.remainingMs),
  everyMin: computed(() => preferences.prefs.announceEveryMin),
  say: (key, params, priority) =>
    announce(
      typeof params.count === 'number' ? t(key, params, params.count) : t(key, params),
      priority,
    ),
});

watchEffect(() => {
  document.documentElement.lang = preferences.prefs.locale;
});

const links = computed(() => [
  { name: 'timer', key: 'nav.timer' },
  { name: 'tasks', key: 'nav.tasks' },
  { name: 'habits', key: 'nav.habits' },
  { name: 'blocklists', key: 'nav.blocklists' },
  { name: 'insights', key: 'nav.insights' },
  ...(isNative() ? [{ name: 'android', key: 'nav.android' }] : []),
  { name: 'settings', key: 'nav.settings' },
]);

// The native block screen mirrors the user's theme, text size and language.
if (isNative()) {
  watch(
    () => preferences.prefs,
    (prefs) => void FocusBlocker.setUiConfig(buildUiConfig(prefs, window.matchMedia.bind(window))),
    { immediate: true, deep: true },
  );
}
</script>

<template>
  <a
    href="#main"
    class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
  >
    {{ t('nav.skipToContent') }}
  </a>

  <header class="border-b-2 border-border">
    <div class="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
      <span class="text-xl font-bold">{{ t('app.name') }}</span>
      <nav v-if="auth.user" :aria-label="t('nav.main')">
        <ul class="flex flex-wrap gap-x-4 gap-y-1">
          <li v-for="link in links" :key="link.name">
            <RouterLink
              :to="{ name: link.name }"
              class="inline-flex min-h-11 items-center px-1 underline-offset-4 hover:underline aria-[current=page]:font-bold aria-[current=page]:underline"
            >
              {{ t(link.key) }}
            </RouterLink>
          </li>
        </ul>
      </nav>
      <button v-if="auth.user" type="button" class="btn" @click="auth.signOut()">
        {{ t('auth.signOut') }}
      </button>
    </div>
  </header>

  <main id="main" class="mx-auto max-w-4xl px-4 py-6">
    <RouterView />
  </main>

  <LiveAnnouncer />
</template>
