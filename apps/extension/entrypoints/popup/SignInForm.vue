<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { send } from '../../lib/useExtensionState';

const { t } = useI18n();

const email = shallowRef('');
const password = shallowRef('');
const busy = shallowRef(false);
const failed = shallowRef(false);

async function submit() {
  busy.value = true;
  failed.value = false;
  const result = await send({ type: 'sign-in', email: email.value, password: password.value });
  failed.value = !result.ok;
  busy.value = false;
}
</script>

<template>
  <form class="flex flex-col gap-3" @submit.prevent="submit">
    <p class="text-sm text-on-surface-muted">{{ t('extension.signInHint') }}</p>
    <div>
      <label for="email" class="mb-1 block font-semibold">{{ t('auth.email') }}</label>
      <input id="email" v-model="email" type="email" autocomplete="email" required class="field" />
    </div>
    <div>
      <label for="password" class="mb-1 block font-semibold">{{ t('auth.password') }}</label>
      <input id="password" v-model="password" type="password" autocomplete="current-password" required class="field" />
    </div>
    <p v-if="failed" role="alert" class="font-semibold text-danger">
      <span aria-hidden="true">⚠ </span>{{ t('auth.error') }}
    </p>
    <button type="submit" class="btn btn-primary" :disabled="busy">{{ t('auth.signIn') }}</button>
  </form>
</template>
