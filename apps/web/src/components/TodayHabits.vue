<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { dayKey, isScheduledOn, type Habit } from '@focus/core';
import { timeZone } from '../lib/device';
import { useTodayStats } from '../composables/useTodayStats';
import { useUserCollection } from '../composables/useUserCollection';
import HabitRow from './HabitRow.vue';

const { t } = useI18n();
const { items } = useUserCollection<Habit>('habits', 'createdAt');
const stats = useTodayStats();

const today = computed(() => dayKey(Date.now(), timeZone()));
const due = computed(() => items.value.filter((h) => !h.archived && isScheduledOn(h, today.value)));
</script>

<template>
  <section v-if="due.length" class="w-full" aria-labelledby="today-habits">
    <h2 id="today-habits" class="text-xl font-bold">{{ t('habits.today') }}</h2>
    <ul>
      <HabitRow v-for="habit in due" :id="habit.id" :key="habit.id" :habit="habit" :stats="stats" compact />
    </ul>
  </section>
</template>
