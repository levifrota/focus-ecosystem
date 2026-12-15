<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { useOnboarding } from '../composables/useOnboarding';
import { clampStep, onboardingSteps } from '../lib/onboarding';
import { isNative } from '../native/platform';
import AppIcon from './AppIcon.vue';

const { t } = useI18n();
const { open, finish } = useOnboarding();

const steps = computed(() => onboardingSteps(isNative()));
const index = shallowRef(0);
const step = computed(() => steps.value[clampStep(index.value, steps.value.length)]!);
const isFirst = computed(() => index.value === 0);
const isLast = computed(() => index.value === steps.value.length - 1);

const dialog = shallowRef<HTMLDialogElement | null>(null);
const heading = shallowRef<HTMLElement | null>(null);

// A native modal dialog gives focus trapping, Escape to close and focus restoration for free.
// The dialog element is watched too: the guide can be asked to open in the same tick it mounts.
watch(
  [open, dialog],
  async ([isOpen, el]) => {
    if (!el) return;
    if (isOpen && !el.open) {
      index.value = 0;
      el.showModal();
      await nextTick();
      heading.value?.focus();
    } else if (!isOpen && el.open) {
      el.close();
    }
  },
  { flush: 'post' },
);

// Moving focus to the new heading makes screen readers announce each step.
async function go(delta: number) {
  index.value = clampStep(index.value + delta, steps.value.length);
  await nextTick();
  heading.value?.focus();
}

// Escape closes the dialog without going through the buttons.
function onClose() {
  if (open.value) finish();
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="t('settings.guide.title')"
    class="m-auto w-[min(92vw,34rem)] rounded-3xl border border-border/40 bg-surface-raised p-0 text-on-surface backdrop:bg-black/60"
    @close="onClose"
  >
    <div v-if="open" class="flex flex-col gap-5 p-6">
      <p class="text-sm font-semibold text-on-surface-muted">
        {{ t('onboarding.progress', { current: index + 1, total: steps.length }) }}
      </p>

      <div class="flex items-start gap-3">
        <AppIcon v-if="step.icon" :name="step.icon" class="mt-1 text-accent" />
        <h2 id="onboarding-title" ref="heading" tabindex="-1" class="text-2xl leading-tight font-bold">
          {{ t(`onboarding.steps.${step.id}.title`) }}
        </h2>
      </div>

      <p>{{ t(`onboarding.steps.${step.id}.body`) }}</p>
      <p class="panel">
        <span class="font-semibold">{{ t('onboarding.tip') }}</span>
        {{ t(`onboarding.steps.${step.id}.tip`) }}
      </p>

      <RouterLink v-if="step.route" :to="{ name: step.route }" class="link self-start" @click="finish">
        {{ t('onboarding.open', { page: t(`onboarding.steps.${step.id}.page`) }) }}
      </RouterLink>

      <div class="flex flex-wrap items-center gap-3">
        <button type="button" class="btn btn-quiet" @click="finish">{{ t('onboarding.skip') }}</button>
        <span class="flex-1" />
        <button v-if="!isFirst" type="button" class="btn" @click="go(-1)">{{ t('onboarding.back') }}</button>
        <button v-if="!isLast" type="button" class="btn btn-primary" @click="go(1)">{{ t('onboarding.next') }}</button>
        <button v-else type="button" class="btn btn-primary" @click="finish">{{ t('onboarding.done') }}</button>
      </div>
    </div>
  </dialog>
</template>
