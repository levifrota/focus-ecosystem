<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Phase, SessionStatus } from '@focus/core';
import { formatClock } from './format';

const { remainingMs, status, phase } = defineProps<{
  remainingMs: number;
  status: SessionStatus;
  phase: Phase;
}>();

const { t } = useI18n();

const clock = computed(() => formatClock(remainingMs));
// Spoken label updates once per minute so assistive tech is not flooded by per-second changes.
const spokenLabel = computed(() => {
  const minuteMs = Math.ceil(remainingMs / 60_000) * 60_000;
  return `${t(`timer.phase.${phase}`)}. ${t('timer.remaining', { time: formatClock(minuteMs) })}`;
});

const glyph = computed(() => ({ idle: '○', running: '▶', paused: '⏸' })[status]);
</script>

<template>
  <section class="text-center" :aria-label="t('timer.title')">
    <p class="mb-1 flex items-center justify-center gap-2 text-lg font-semibold">
      <span aria-hidden="true">{{ glyph }}</span>
      <span>{{ status === 'idle' ? t('timer.status.idle') : t(`timer.phase.${phase}`) }}</span>
      <span v-if="status !== 'idle'" class="text-on-surface-muted">
        · {{ t(`timer.status.${status}`) }}
      </span>
    </p>
    <div role="timer" :aria-label="spokenLabel" class="text-7xl font-bold tabular-nums">
      <span aria-hidden="true">{{ clock }}</span>
    </div>
  </section>
</template>
