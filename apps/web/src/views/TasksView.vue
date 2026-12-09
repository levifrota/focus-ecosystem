<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { completeTask, createTask, type Task } from '@focus/core';
import AppIcon from '../components/AppIcon.vue';
import PageHeading from '../components/PageHeading.vue';
import { useUserCollection } from '../composables/useUserCollection';
import { useFocusStore } from '../stores/focus';

const { t } = useI18n();
const router = useRouter();
const focus = useFocusStore();
const { items: tasks, loading, save, remove } = useUserCollection<Task>('tasks', 'order');

const title = shallowRef('');
const estimate = shallowRef(1);

async function add() {
  if (!title.value.trim()) return;
  await save(crypto.randomUUID(), createTask({ title: title.value, estimatePomodoros: estimate.value }, Date.now()));
  title.value = '';
}

async function focusOn(id: string) {
  await focus.start('pomodoro', id);
  await router.push({ name: 'timer' });
}
</script>

<template>
  <PageHeading>{{ t('tasks.title') }}</PageHeading>

  <form class="panel mb-6 flex flex-wrap items-end gap-3" @submit.prevent="add">
    <div class="min-w-0 flex-1 basis-48">
      <label for="task-title" class="field-label">{{ t('tasks.titleLabel') }}</label>
      <input id="task-title" v-model="title" type="text" maxlength="200" required class="field" />
    </div>
    <div>
      <label for="task-estimate" class="field-label">{{ t('tasks.estimate') }}</label>
      <input
        id="task-estimate"
        v-model.number="estimate"
        type="number"
        min="0"
        max="100"
        class="field w-28"
      />
    </div>
    <button type="submit" class="btn btn-primary">{{ t('tasks.addButton') }}</button>
  </form>

  <p v-if="!loading && tasks.length === 0" class="text-on-surface-muted">{{ t('tasks.empty') }}</p>

  <ul v-else>
    <li v-for="task in tasks" :key="task.id" class="row">
      <input
        type="checkbox"
        class="size-6 accent-(--accent)"
        :checked="task.status === 'done'"
        :disabled="task.status === 'done'"
        :aria-label="t('tasks.doneLabel', { title: task.title })"
        @change="save(task.id, completeTask(task, Date.now()))"
      />
      <div class="min-w-0 flex-1 basis-40">
        <p class="font-semibold" :class="{ 'line-through': task.status === 'done' }">
          {{ task.title }}
          <span v-if="task.status === 'done'" class="text-success">
            <span aria-hidden="true">✓ </span>{{ t('tasks.statusDone') }}
          </span>
        </p>
        <p class="text-sm text-on-surface-muted">
          {{ t('tasks.progress', { done: task.completedPomodoros, total: task.estimatePomodoros }) }}
        </p>
      </div>
      <button
        v-if="task.status !== 'done' && focus.session.status === 'idle'"
        type="button"
        class="btn"
        @click="focusOn(task.id)"
      >
        {{ t('tasks.focusOn') }}
      </button>
      <button
        type="button"
        class="btn btn-quiet text-danger"
        :aria-label="t('tasks.deleteLabel', { title: task.title })"
        @click="remove(task.id)"
      >
        <AppIcon name="trash" />
      </button>
    </li>
  </ul>
</template>
