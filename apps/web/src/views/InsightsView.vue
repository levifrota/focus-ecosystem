<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { dayKey, summarizeWeek, type DayStats } from '@focus/core';
import { watchCollection } from '@focus/firebase';
import PageHeading from '../components/PageHeading.vue';
import { db } from '../lib/firebase';
import { timeZone } from '../lib/device';
import { useAuthStore } from '../stores/auth';

const { t, locale } = useI18n();
const auth = useAuthStore();

const stats = shallowRef<Record<string, DayStats>>({});
let stop: (() => void) | undefined;
watch(
  () => auth.uid,
  (uid) => {
    stop?.();
    if (!uid) return;
    stop = watchCollection<DayStats>(db, uid, 'stats', '__name__', (items) => {
      stats.value = Object.fromEntries(items.map(({ id, focusMs, sessions }) => [id, { focusMs, sessions }]));
    });
  },
  { immediate: true },
);
onScopeDispose(() => stop?.());

const week = computed(() => summarizeWeek(stats.value, dayKey(Date.now(), timeZone())));
const longest = computed(() => Math.max(1, ...week.value.days.map((d) => d.focusMs)));

function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  return t('insights.duration', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

function dayLabel(day: string): string {
  return new Intl.DateTimeFormat(locale.value, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}
</script>

<template>
  <PageHeading>{{ t('insights.title') }}</PageHeading>

  <p v-if="week.totalSessions === 0 && week.totalFocusMs === 0">{{ t('insights.empty') }}</p>

  <template v-else>
    <dl class="mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
      <div class="rounded-lg border-2 border-border bg-surface-raised p-3">
        <dt class="text-sm text-on-surface-muted">{{ t('insights.total') }}</dt>
        <dd class="text-2xl font-bold">{{ duration(week.totalFocusMs) }}</dd>
      </div>
      <div class="rounded-lg border-2 border-border bg-surface-raised p-3">
        <dt class="text-sm text-on-surface-muted">{{ t('insights.sessions') }}</dt>
        <dd class="text-2xl font-bold">{{ week.totalSessions }}</dd>
      </div>
      <div class="rounded-lg border-2 border-border bg-surface-raised p-3">
        <dt class="text-sm text-on-surface-muted">{{ t('insights.best') }}</dt>
        <dd class="text-2xl font-bold">{{ week.bestDay ? dayLabel(week.bestDay) : '\u2014' }}</dd>
      </div>
      <div class="rounded-lg border-2 border-border bg-surface-raised p-3">
        <dt class="text-sm text-on-surface-muted">{{ t('insights.streak') }}</dt>
        <dd class="text-2xl font-bold">{{ t('insights.streakValue', week.streak) }}</dd>
      </div>
    </dl>

    <table class="w-full border-collapse text-left">
      <caption class="mb-2 text-left font-semibold">{{ t('insights.caption') }}</caption>
      <thead>
        <tr class="border-b-2 border-border">
          <th scope="col" class="py-2 pr-3">{{ t('insights.day') }}</th>
          <th scope="col" class="py-2 pr-3">{{ t('insights.focus') }}</th>
          <th scope="col" class="w-1/2 py-2" aria-hidden="true" />
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in week.days" :key="d.day" class="border-b border-border">
          <th scope="row" class="py-2 pr-3 font-normal">{{ dayLabel(d.day) }}</th>
          <td class="py-2 pr-3 tabular-nums">{{ duration(d.focusMs) }}</td>
          <td class="py-2" aria-hidden="true">
            <div class="h-4 rounded bg-accent" :style="{ width: `${(d.focusMs / longest) * 100}%`, minWidth: d.focusMs ? '0.25rem' : '0' }" />
          </td>
        </tr>
      </tbody>
    </table>
  </template>
</template>
