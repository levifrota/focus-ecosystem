<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { dayKey, habitProgress, habitStreak, type DayStats, type Habit } from '@focus/core';
import { saveItem, watchCollection, removeItem } from '@focus/firebase';
import { db } from '../lib/firebase';
import { timeZone } from '../lib/device';
import AppIcon from './AppIcon.vue';
import { useAuthStore } from '../stores/auth';

const { habit, id, stats, compact = false } = defineProps<{
  habit: Habit;
  id: string;
  stats: DayStats;
  compact?: boolean;
}>();
defineEmits<{ remove: [] }>();

const { t } = useI18n();
const auth = useAuthStore();

const logs = shallowRef<Array<{ id: string; completed: boolean }>>([]);
const today = computed(() => dayKey(Date.now(), timeZone()));

let stop: (() => void) | undefined;
watch(
  () => auth.uid,
  (uid) => {
    stop?.();
    if (!uid) return;
    stop = watchCollection<{ completed: boolean }>(db, uid, `habits/${id}/logs`, '__name__', (items) => {
      logs.value = items;
    });
  },
  { immediate: true },
);
onScopeDispose(() => stop?.());

const completedDays = computed(() => new Set(logs.value.filter((l) => l.completed).map((l) => l.id)));
const loggedToday = computed(() => completedDays.value.has(today.value));
const progress = computed(() => habitProgress(habit, stats, loggedToday.value));
const doneToday = computed(() => progress.value.done);
const streak = computed(() => habitStreak(habit, completedDays.value, today.value));

const logPath = () => `habits/${id}/logs/${today.value}`;
const toggle = () =>
  doneToday.value
    ? removeItem(db, auth.uid!, logPath())
    : saveItem(db, auth.uid!, logPath(), { completed: true, source: 'manual', value: 1 });
</script>

<template>
  <li class="row">
    <div class="min-w-0 flex-1 basis-40">
      <p class="font-semibold">{{ habit.name }}</p>
      <template v-if="progress.unit">
        <p class="text-sm text-on-surface-muted">
          {{ t(`habits.progress.${progress.unit}`, { current: progress.current, goal: progress.goal }) }}
        </p>
        <div class="mt-1 h-2 overflow-hidden rounded-full bg-on-surface/15" aria-hidden="true">
          <div class="h-full rounded-full bg-accent" :style="{ width: `${(progress.current / progress.goal) * 100}%` }" />
        </div>
      </template>
      <p class="mt-1 text-sm font-semibold" :class="doneToday ? 'text-success' : 'text-on-surface-muted'">
        <span aria-hidden="true">{{ doneToday ? '\u2713' : '\u25cb' }}</span>
        {{ doneToday ? t('habits.todayDone') : t('habits.todayOpen') }}
        <span class="font-normal text-on-surface-muted"> &middot; {{ t('habits.streak', streak) }}</span>
      </p>
    </div>
    <button
      v-if="habit.target.type === 'manual'"
      type="button"
      class="btn"
      :class="{ 'btn-primary': !doneToday }"
      :aria-label="doneToday ? t('habits.undo', { name: habit.name }) : t('habits.markDone', { name: habit.name })"
      @click="toggle"
    >
      <AppIcon :name="doneToday ? 'undo' : 'check'" />
      {{ doneToday ? t('habits.undoButton') : t('habits.doneButton') }}
    </button>
    <RouterLink
      v-else-if="!doneToday"
      :to="{ name: 'timer' }"
      class="btn btn-primary"
      :aria-label="`${t('habits.startFocus')}: ${habit.name}`"
    >
      <AppIcon name="timer" />
      {{ t('habits.startFocus') }}
    </RouterLink>
    <button
      v-if="!compact"
      type="button"
      class="btn btn-quiet text-danger"
      :aria-label="t('habits.deleteLabel', { name: habit.name })"
      @click="$emit('remove')"
    >
      <AppIcon name="trash" />
    </button>
  </li>
</template>
