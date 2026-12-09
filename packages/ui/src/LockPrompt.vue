<script setup lang="ts">
import { shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { verifyLock, type LockInfo } from '@focus/core';

const { lock } = defineProps<{ lock: LockInfo }>();
const emit = defineEmits<{ confirm: []; cancel: [] }>();

const { t } = useI18n();
const id = useId();
const password = shallowRef('');
const wrong = shallowRef(false);
const checking = shallowRef(false);

async function submit() {
  checking.value = true;
  wrong.value = false;
  const ok = await verifyLock(lock, password.value);
  checking.value = false;
  if (ok) emit('confirm');
  else {
    wrong.value = true;
    password.value = '';
  }
}
</script>

<template>
  <form class="flex w-full flex-col gap-3" @submit.prevent="submit">
    <div>
      <label :for="id" class="mb-1 block text-sm font-semibold text-on-surface-muted">
        {{ t('timer.lock.prompt.title') }}
      </label>
      <input
        :id="id"
        v-model="password"
        type="password"
        autocomplete="off"
        required
        class="field"
        :aria-describedby="wrong ? `${id}-error` : undefined"
        :aria-invalid="wrong"
      />
      <p v-if="wrong" :id="`${id}-error`" role="alert" class="mt-1 font-semibold text-danger">
        <span aria-hidden="true">&#9888; </span>{{ t('timer.lock.prompt.wrong') }}
      </p>
    </div>
    <div class="flex gap-3">
      <button type="submit" class="btn btn-primary flex-1" :disabled="checking">{{ t('timer.lock.prompt.submit') }}</button>
      <button type="button" class="btn flex-1" @click="emit('cancel')">{{ t('timer.lock.prompt.cancel') }}</button>
    </div>
  </form>
</template>
