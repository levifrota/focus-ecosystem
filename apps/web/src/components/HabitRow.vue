<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { dayKey, habitStreak, type Habit } from '@focus/core';
import { saveItem, watchCollection, removeItem } from '@focus/firebase';
import { db } from '../lib/firebase';
import { timeZone } from '../lib/device';
import { useAuthStore } from '../stores/auth';

const { habit, id } = defineProps<{ habit: Habit; id: string }>();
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
const doneToday = computed(() => completedDays.value.has(today.value));
const streak = computed(() => habitStreak(habit, completedDays.value, today.value));

const logPath = () => `habits/${id}/logs/${today.value}`;
const toggle = () =>
  doneToday.value
    ? removeItem(db, auth.uid!, logPath())
    : saveItem(db, auth.uid!, logPath(), { completed: true, source: 'manual', value: 1 });
</script>

<template>
  <li class="flex flex-wrap items-center gap-3 rounded-lg border-2 border-border bg-surface-raised p-3">
    <div class="min-w-40 flex-1">
      <p class="font-semibold">{{ habit.name }}</p>
      <p class="text-sm text-on-surface-muted">
        {{ t(`habits.target.${habit.target.type}`)
        }}<template v-if="habit.target.type !== 'manual'">: {{ habit.target.value }}</template>
        · {{ t('habits.streak', streak) }}
      </p>
      <p class="font-semibold" :class="doneToday ? 'text-success' : 'text-on-surface-muted'">
        <span aria-hidden="true">{{ doneToday ? '✓' : '○' }}</span>
        {{ doneToday ? t('habits.todayDone') : t('habits.todayOpen') }}
      </p>
    </div>
    <button
      v-if="habit.target.type === 'manual'"
      type="button"
      class="btn"
      :aria-label="doneToday ? t('habits.undo', { name: habit.name }) : t('habits.markDone', { name: habit.name })"
      @click="toggle"
    >
      {{ doneToday ? '↺' : '✓' }}
    </button>
    <button
      type="button"
      class="btn btn-danger"
      :aria-label="t('habits.deleteLabel', { name: habit.name })"
      @click="$emit('remove')"
    >
      {{ t('common.delete') }}
    </button>
  </li>
</template>
