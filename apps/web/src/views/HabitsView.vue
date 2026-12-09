<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Habit, HabitTargetType } from '@focus/core';
import HabitRow from '../components/HabitRow.vue';
import PageHeading from '../components/PageHeading.vue';
import { useTodayStats } from '../composables/useTodayStats';
import { useUserCollection } from '../composables/useUserCollection';

const { t } = useI18n();
const { items: habits, loading, save, remove } = useUserCollection<Habit>('habits', 'createdAt');

const todayStats = useTodayStats();

const name = shallowRef('');
const type = shallowRef<HabitTargetType>('focusMinutes');
const value = shallowRef(60);

const targetTypes: HabitTargetType[] = ['manual', 'focusMinutes', 'sessions'];
const needsValue = computed(() => type.value !== 'manual');

async function add() {
  const trimmed = name.value.trim();
  if (!trimmed) return;
  await save(crypto.randomUUID(), {
    name: trimmed.slice(0, 100),
    schedule: [],
    target: { type: type.value, value: needsValue.value ? Math.max(1, Math.trunc(value.value)) : 0 },
    archived: false,
    createdAt: Date.now(),
  });
  name.value = '';
}
</script>

<template>
  <PageHeading>{{ t('habits.title') }}</PageHeading>

  <form class="panel mb-6 flex flex-wrap items-end gap-3" @submit.prevent="add">
    <div class="min-w-0 flex-1 basis-48">
      <label for="habit-name" class="field-label">{{ t('habits.nameLabel') }}</label>
      <input id="habit-name" v-model="name" type="text" maxlength="100" required class="field" />
    </div>
    <div>
      <label for="habit-type" class="field-label">{{ t('habits.target.label') }}</label>
      <select id="habit-type" v-model="type" class="field">
        <option v-for="option in targetTypes" :key="option" :value="option">
          {{ t(`habits.target.${option}`) }}
        </option>
      </select>
    </div>
    <div v-if="needsValue">
      <label for="habit-value" class="field-label">{{ t('habits.valueLabel') }}</label>
      <input id="habit-value" v-model.number="value" type="number" min="1" max="1440" class="field w-28" />
    </div>
    <button type="submit" class="btn btn-primary">{{ t('habits.addButton') }}</button>
  </form>

  <p v-if="!loading && habits.length === 0" class="text-on-surface-muted">{{ t('habits.empty') }}</p>

  <ul v-else>
    <HabitRow v-for="habit in habits" :id="habit.id" :key="habit.id" :habit="habit" :stats="todayStats" @remove="remove(habit.id)" />
  </ul>
</template>
