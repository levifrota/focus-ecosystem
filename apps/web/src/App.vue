<script setup lang="ts">
import { computed, watch, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, RouterView } from 'vue-router';
import { FocusBlocker } from '@focus/capacitor-focus-blocker';
import { LiveAnnouncer, useAnnouncer, usePreferencesStore, useTimerAnnouncements } from '@focus/ui';
import AppIcon from './components/AppIcon.vue';
import OnboardingGuide from './components/OnboardingGuide.vue';
import { useAuthStore } from './stores/auth';
import { useFocusStore } from './stores/focus';
import { useOnboarding } from './composables/useOnboarding';
import { useProfileSync } from './composables/useProfileSync';
import { buildUiConfig } from './native/uiConfig';
import { isNative } from './native/platform';

const { t } = useI18n();
const auth = useAuthStore();
const focus = useFocusStore();
const preferences = usePreferencesStore();
const { announce } = useAnnouncer();

useProfileSync();

// The first time someone signs in on this device the guide opens by itself.
const onboarding = useOnboarding();
watch(
  () => auth.user,
  (user) => {
    if (user) onboarding.showIfNew();
  },
  { immediate: true },
);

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

const links = [
  { name: 'timer', key: 'nav.timer', icon: 'timer' },
  { name: 'tasks', key: 'nav.tasks', icon: 'tasks' },
  { name: 'habits', key: 'nav.habits', icon: 'habits' },
  { name: 'blocklists', key: 'nav.blocklists', icon: 'blocklists' },
  { name: 'insights', key: 'nav.insights', icon: 'insights' },
] as const;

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
    class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-accent focus:px-5 focus:py-3 focus:text-on-accent"
  >
    {{ t('nav.skipToContent') }}
  </a>

  <header class="mx-auto flex max-w-4xl items-center gap-4 px-5 pb-2" :style="{ paddingTop: 'calc(var(--inset-top) + 1rem)' }">
    <RouterLink :to="{ name: 'timer' }" class="flex items-center gap-2 text-2xl font-bold tracking-tight">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" class="text-accent">
        <clipPath id="logo-clip"><circle cx="16" cy="16" r="13.2" /></clipPath>
        <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2.5" />
        <path clip-path="url(#logo-clip)" d="M0 18q4-3 8 0t8 0 8 0 8 0v14H0z" fill="currentColor" />
      </svg>
      {{ t('app.name') }}
    </RouterLink>

    <nav
      v-if="auth.user"
      :aria-label="t('nav.main')"
      class="fixed inset-x-0 bottom-0 z-40 border-t border-border/40 bg-surface-raised lg:static lg:ml-auto lg:border-0 lg:bg-transparent"
      :style="{ paddingBottom: 'var(--inset-bottom)' }"
    >
      <ul class="mx-auto grid max-w-xl grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))] gap-x-1 px-2 pt-1.5 pb-1.5 lg:flex lg:max-w-none lg:gap-1 lg:p-0">
        <li v-for="link in links" :key="link.name" class="min-w-0 lg:flex-none">
          <RouterLink
            :to="{ name: link.name }"
            class="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-center text-[0.7rem] leading-tight font-semibold [overflow-wrap:anywhere] text-on-surface-muted lg:min-h-12 lg:flex-row lg:gap-2 lg:px-4 lg:text-base aria-[current=page]:text-accent"
          >
            <span class="rounded-full px-3 py-1 group-aria-[current=page]:bg-accent/15 lg:p-0 lg:group-aria-[current=page]:bg-transparent">
              <AppIcon :name="link.icon" />
            </span>
            {{ t(link.key) }}
          </RouterLink>
        </li>
      </ul>
    </nav>

    <RouterLink
      v-if="auth.user"
      :to="{ name: 'settings' }"
      :aria-label="t('nav.settings')"
      class="btn btn-quiet ml-auto !px-3 lg:ml-1"
    >
      <AppIcon name="settings" />
    </RouterLink>
  </header>

  <main id="main" class="mx-auto max-w-4xl px-5 pt-4 pb-32 lg:pb-12">
    <RouterView />
  </main>

  <OnboardingGuide v-if="auth.user" />
  <LiveAnnouncer />
</template>
