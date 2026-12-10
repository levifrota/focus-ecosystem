<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { remainingMs, shouldBlock } from '@focus/core';
import { LiveAnnouncer, formatClock, useAnnouncer } from '@focus/ui';
import { useProfilePreferences } from '../../lib/bootstrap';
import { returnUrl } from '../../lib/returnUrl';
import { send, useExtensionState } from '../../lib/useExtensionState';

const MINDFUL_WAIT_SECONDS = 10;

const { t } = useI18n();
const state = useExtensionState();
const { announce } = useAnnouncer();
useProfilePreferences(state);

const params = new URLSearchParams(location.search);
const domain = params.get('domain') ?? '';
const mindful = params.get('mode') === 'mindful';

const now = shallowRef(Date.now());
const secondsLeft = shallowRef(MINDFUL_WAIT_SECONDS);
const ticker = setInterval(() => {
  now.value = Date.now();
  if (secondsLeft.value > 0) {
    secondsLeft.value -= 1;
    if (secondsLeft.value === 0) announce(t('blocked.mindful.ready'));
  }
}, 1000);
onScopeDispose(() => clearInterval(ticker));

const remaining = computed(() => (state.value.session ? remainingMs(state.value.session, now.value) : 0));
const sessionBlocking = computed(() => !!state.value.session && shouldBlock(state.value.session, now.value));
// A site that is only on the always-blocked list is not tied to any focus phase.
const standingOnly = computed(() => !sessionBlocking.value && state.value.standing.domains.includes(domain));
const canContinue = computed(() => mindful && secondsLeft.value === 0);
const heading = useTemplateRef<HTMLHeadingElement>('heading');
onMounted(() => heading.value?.focus());

const goBack = () => (history.length > 1 ? history.back() : window.close());

async function continueToSite() {
  const result = await send({ type: 'allow', domain });
  if (result.ok) location.replace(returnUrl(location.href, domain));
}
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-4 py-10 text-center">
    <h1 ref="heading" tabindex="-1" class="text-3xl font-bold">
      {{ standingOnly ? t('blocked.standing.title') : t('blocked.title') }}
    </h1>
    <p>{{ standingOnly ? t('blocked.standing.description', { domain }) : t('blocked.description', { domain }) }}</p>
    <p v-if="!standingOnly" class="text-lg font-semibold tabular-nums">
      {{ t('blocked.remaining', { time: formatClock(remaining) }) }}
    </p>

    <template v-if="mindful">
      <p class="text-lg">{{ t('blocked.mindful.prompt') }}</p>
      <div class="breath mx-auto size-24 rounded-full border-4 border-accent" aria-hidden="true" />
      <p aria-hidden="true" class="text-on-surface-muted">{{ t('blocked.mindful.breathIn') }} · {{ t('blocked.mindful.breathOut') }}</p>
      <p v-if="!canContinue" class="font-semibold">{{ t('blocked.mindful.wait', { seconds: secondsLeft }) }}</p>
    </template>

    <div class="flex flex-wrap justify-center gap-3">
      <button type="button" class="btn btn-primary" @click="goBack">{{ t('blocked.goBack') }}</button>
      <button v-if="mindful" type="button" class="btn" :disabled="!canContinue" @click="continueToSite">
        {{ t('blocked.mindful.continue', { domain }) }}
      </button>
    </div>

    <LiveAnnouncer />
  </main>
</template>

<style scoped>
.breath {
  animation: breathe 8s ease-in-out infinite;
}
@keyframes breathe {
  0%,
  100% {
    transform: scale(0.7);
  }
  50% {
    transform: scale(1.1);
  }
}
</style>
