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

  <p v-if="week.totalSessions === 0 && week.totalFocusMs === 0" class="text-on-surface-muted">{{ t('insights.empty') }}</p>

  <template v-else>
    <dl class="mb-5">
      <div>
        <dt class="text-on-surface-muted">{{ t('insights.total') }}</dt>
        <dd class="text-6xl leading-none font-bold tracking-tight">{{ duration(week.totalFocusMs) }}</dd>
      </div>
    </dl>
    <dl class="mb-8 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-6 gap-y-4 border-y border-on-surface/15 py-4">
      <div>
        <dt class="text-sm text-on-surface-muted">{{ t('insights.sessions') }}</dt>
        <dd class="text-2xl font-bold">{{ week.totalSessions }}</dd>
      </div>
      <div>
        <dt class="text-sm text-on-surface-muted">{{ t('insights.best') }}</dt>
        <dd class="text-2xl font-bold">{{ week.bestDay ? dayLabel(week.bestDay) : '\u2014' }}</dd>
      </div>
      <div>
        <dt class="text-sm text-on-surface-muted">{{ t('insights.streak') }}</dt>
        <dd class="text-2xl font-bold">{{ t('insights.streakValue', week.streak) }}</dd>
      </div>
    </dl>

    <table class="w-full border-collapse text-left">
      <caption class="mb-3 text-left text-xl font-bold">{{ t('insights.caption') }}</caption>
      <thead>
        <tr class="border-b-2 border-border text-on-surface-muted">
          <th scope="col" class="py-2 pr-3">{{ t('insights.day') }}</th>
          <th scope="col" class="py-2 pr-3">{{ t('insights.focus') }}</th>
          <th scope="col" class="w-1/2 py-2" aria-hidden="true" />
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in week.days" :key="d.day" class="border-b border-on-surface/15">
          <th scope="row" class="py-2 pr-3 font-normal">{{ dayLabel(d.day) }}</th>
          <td class="py-2 pr-3 tabular-nums">{{ duration(d.focusMs) }}</td>
          <td class="py-2" aria-hidden="true">
            <div class="h-4 rounded-full bg-accent" :style="{ width: `${(d.focusMs / longest) * 100}%`, minWidth: d.focusMs ? '0.25rem' : '0' }" />
          </td>
        </tr>
      </tbody>
    </table>
  </template>
</template>
