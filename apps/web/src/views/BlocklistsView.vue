<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { parseDomainList, type BlockMode } from '@focus/core';
import AppIcon from '../components/AppIcon.vue';
import AppPicker from '../components/AppPicker.vue';
import PageHeading from '../components/PageHeading.vue';
import StandingBlockPanel from '../components/StandingBlockPanel.vue';
import { useUserCollection } from '../composables/useUserCollection';
import { isNative } from '../native/platform';

interface Blocklist {
  name: string;
  domains: string[];
  androidPackages: string[];
  defaultMode: BlockMode;
  createdAt: number;
  updatedAt: number;
}

const { t } = useI18n();
const { items: lists, loading, save, remove } = useUserCollection<Blocklist>('blocklists', 'createdAt');

const editingId = shallowRef<string | null>(null);
const createdAt = shallowRef(0);
const name = shallowRef('');
const domainsText = shallowRef('');
const packagesText = shallowRef('');
const native = isNative();
const selectedPackages = computed({
  get: () => packagesText.value.split('\n').map((p) => p.trim()).filter(Boolean),
  set: (value: string[]) => (packagesText.value = value.join('\n')),
});
const defaultMode = shallowRef<BlockMode>('strict');
const invalid = shallowRef<string[]>([]);

const modes: BlockMode[] = ['strict', 'mindful'];

function reset() {
  editingId.value = null;
  name.value = '';
  domainsText.value = '';
  packagesText.value = '';
  defaultMode.value = 'strict';
  invalid.value = [];
}

function edit(list: Blocklist & { id: string }) {
  editingId.value = list.id;
  createdAt.value = list.createdAt;
  name.value = list.name;
  domainsText.value = list.domains.join('\n');
  packagesText.value = list.androidPackages.join('\n');
  defaultMode.value = list.defaultMode;
  invalid.value = [];
}

async function submit() {
  const parsed = parseDomainList(domainsText.value);
  invalid.value = parsed.invalid;
  if (parsed.invalid.length > 0 || !name.value.trim()) return;

  const now = Date.now();
  const packages = [...new Set(packagesText.value.split('\n').map((p) => p.trim()).filter(Boolean))];
  await save(editingId.value ?? crypto.randomUUID(), {
    name: name.value.trim().slice(0, 100),
    domains: parsed.domains,
    androidPackages: packages.slice(0, 500),
    defaultMode: defaultMode.value,
    createdAt: editingId.value ? createdAt.value : now,
    updatedAt: now,
  });
  reset();
}
</script>

<template>
  <PageHeading>{{ t('blocklists.title') }}</PageHeading>

  <StandingBlockPanel class="mb-8" />

  <form class="panel mb-6 flex flex-col gap-4" @submit.prevent="submit">
    <div>
      <label for="bl-name" class="field-label">{{ t('blocklists.nameLabel') }}</label>
      <input id="bl-name" v-model="name" type="text" maxlength="100" required class="field" />
    </div>
    <div>
      <label for="bl-domains" class="field-label">{{ t('blocklists.domains') }}</label>
      <textarea
        id="bl-domains"
        v-model="domainsText"
        rows="5"
        class="field font-mono"
        aria-describedby="bl-domains-hint bl-domains-error"
      />
      <p id="bl-domains-hint" class="text-sm text-on-surface-muted">{{ t('blocklists.domainHint') }}</p>
      <p id="bl-domains-error" role="alert" class="font-semibold text-danger">
        <template v-if="invalid.length">
          <span aria-hidden="true">⚠ </span>{{ t('blocklists.invalid', { list: invalid.join(', ') }) }}
        </template>
      </p>
    </div>
    <AppPicker v-if="native" v-model="selectedPackages" />
    <div v-else>
      <label for="bl-packages" class="field-label">{{ t('blocklists.apps') }}</label>
      <textarea
        id="bl-packages"
        v-model="packagesText"
        rows="3"
        class="field font-mono"
        aria-describedby="bl-packages-hint"
      />
      <p id="bl-packages-hint" class="text-sm text-on-surface-muted">{{ t('blocklists.packagesHint') }}</p>
    </div>
    <div>
      <label for="bl-mode" class="field-label">{{ t('blocklists.defaultMode') }}</label>
      <select id="bl-mode" v-model="defaultMode" class="field">
        <option v-for="mode in modes" :key="mode" :value="mode">{{ t(`timer.blockMode.${mode}`) }}</option>
      </select>
    </div>
    <div class="flex gap-3">
      <button type="submit" class="btn btn-primary">{{ t('blocklists.save') }}</button>
      <button v-if="editingId" type="button" class="btn" @click="reset">{{ t('common.cancel') }}</button>
    </div>
  </form>

  <p v-if="!loading && lists.length === 0" class="text-on-surface-muted">{{ t('blocklists.empty') }}</p>

  <ul v-else>
    <li v-for="list in lists" :key="list.id" class="row">
      <div class="min-w-0 flex-1 basis-40">
        <p class="font-semibold">{{ list.name }}</p>
        <p class="text-sm text-on-surface-muted">
          {{ t('blocklists.counts', { domains: list.domains.length, apps: list.androidPackages.length }) }}
        </p>
      </div>
      <button type="button" class="btn" :aria-label="t('blocklists.editLabel', { name: list.name })" @click="edit(list)">
        {{ t('common.edit') }}
      </button>
      <button
        type="button"
        class="btn btn-quiet text-danger"
        :aria-label="t('blocklists.deleteLabel', { name: list.name })"
        @click="remove(list.id)"
      >
        <AppIcon name="trash" />
      </button>
    </li>
  </ul>
</template>
