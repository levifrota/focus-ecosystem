<script setup lang="ts">
import { computed, onMounted, shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { FocusBlocker, type InstalledApp } from '@focus/capacitor-focus-blocker';

const { legend = '' } = defineProps<{ legend?: string }>();
const selected = defineModel<string[]>({ required: true });
const searchId = useId();

const { t } = useI18n();
const apps = shallowRef<InstalledApp[]>([]);
const query = shallowRef('');

onMounted(async () => {
  apps.value = (await FocusBlocker.listInstalledApps()).apps;
});

const visible = computed(() => {
  const q = query.value.trim().toLowerCase();
  return q ? apps.value.filter((a) => a.label.toLowerCase().includes(q) || a.packageName.includes(q)) : apps.value;
});
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="field-label">{{ legend || t('blocklists.apps') }}</legend>
    <label :for="searchId" class="field-label">{{ t('android.apps.search') }}</label>
    <input :id="searchId" v-model="query" type="search" class="field mb-2" />
    <p role="status" class="mb-2 text-sm text-on-surface-muted">{{ t('android.apps.selected', selected.length) }}</p>
    <ul class="max-h-80 overflow-y-auto rounded-2xl border-2 border-border bg-surface">
      <li v-for="app in visible" :key="app.packageName" class="border-b border-border last:border-b-0">
        <label class="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
          <input v-model="selected" type="checkbox" :value="app.packageName" class="size-5 accent-(--accent)" />
          <span>{{ app.label }}</span>
        </label>
      </li>
    </ul>
  </fieldset>
</template>
