<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { type TimerConfig } from '@focus/core';
import { PreferencesPanel } from '@focus/ui';
import PageHeading from '../components/PageHeading.vue';
import { useFocusStore } from '../stores/focus';

const { t } = useI18n();
const focus = useFocusStore();

const MINUTE = 60_000;
const durationFields = [
  { key: 'focusMs', label: 'focus', min: 1, max: 180 },
  { key: 'shortBreakMs', label: 'shortBreak', min: 1, max: 60 },
  { key: 'longBreakMs', label: 'longBreak', min: 1, max: 120 },
  { key: 'deepWorkMs', label: 'deepWork', min: 1, max: 480 },
] as const;

function setDuration(key: keyof TimerConfig, minutes: number, min: number, max: number) {
  if (!Number.isFinite(minutes)) return;
  const clamped = Math.min(max, Math.max(min, Math.round(minutes)));
  focus.saveTimerConfig({ ...focus.timerConfig, [key]: clamped * MINUTE });
}

function setCycles(cycles: number) {
  if (!Number.isFinite(cycles)) return;
  focus.saveTimerConfig({
    ...focus.timerConfig,
    cyclesBeforeLongBreak: Math.min(12, Math.max(1, Math.round(cycles))),
  });
}
</script>

<template>
  <PageHeading>{{ t('settings.title') }}</PageHeading>

  <div class="flex flex-col gap-8">
    <PreferencesPanel />

    <fieldset class="min-w-0">
      <legend class="mb-2 text-base font-semibold">{{ t('timer.title') }}</legend>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-4">
        <div v-for="field in durationFields" :key="field.key">
          <label :for="`d-${field.key}`" class="mb-1 block">{{ t(`settings.durations.${field.label}`) }}</label>
          <input
            :id="`d-${field.key}`"
            type="number"
            :min="field.min"
            :max="field.max"
            class="field"
            :value="focus.timerConfig[field.key] / MINUTE"
            @change="setDuration(field.key, ($event.target as HTMLInputElement).valueAsNumber, field.min, field.max)"
          />
        </div>
        <div>
          <label for="d-cycles" class="mb-1 block">{{ t('settings.durations.cycles') }}</label>
          <input
            id="d-cycles"
            type="number"
            min="1"
            max="12"
            class="field"
            :value="focus.timerConfig.cyclesBeforeLongBreak"
            @change="setCycles(($event.target as HTMLInputElement).valueAsNumber)"
          />
        </div>
      </div>
    </fieldset>
  </div>
</template>
