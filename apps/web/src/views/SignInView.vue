<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import PageHeading from '../components/PageHeading.vue';
import { useAuthStore } from '../stores/auth';

const { t } = useI18n();
const auth = useAuthStore();
const router = useRouter();

const email = shallowRef('');
const password = shallowRef('');
const busy = shallowRef(false);

async function submit(action: 'signIn' | 'signUp') {
  busy.value = true;
  const ok = await auth[action](email.value, password.value);
  busy.value = false;
  if (ok) await router.replace({ name: 'timer' });
}

async function google() {
  busy.value = true;
  const ok = await auth.signInWithGoogle();
  busy.value = false;
  if (ok) await router.replace({ name: 'timer' });
}
</script>

<template>
  <div class="mx-auto max-w-md">
    <PageHeading>{{ t('auth.signIn') }}</PageHeading>

    <form class="flex flex-col gap-4" @submit.prevent="submit('signIn')">
      <div>
        <label for="email" class="mb-1 block font-semibold">{{ t('auth.email') }}</label>
        <input id="email" v-model="email" type="email" autocomplete="email" required class="field" />
      </div>
      <div>
        <label for="password" class="mb-1 block font-semibold">{{ t('auth.password') }}</label>
        <input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          minlength="6"
          required
          class="field"
        />
      </div>

      <p v-if="auth.failed" role="alert" class="font-semibold text-danger">
        <span aria-hidden="true">⚠ </span>{{ t(auth.errorKey) }}
      </p>

      <div class="flex flex-wrap gap-3">
        <button type="submit" class="btn btn-primary" :disabled="busy">{{ t('auth.signIn') }}</button>
        <button type="button" class="btn" :disabled="busy" @click="submit('signUp')">
          {{ t('auth.signUp') }}
        </button>
      </div>
      <button type="button" class="btn" :disabled="busy" @click="google">{{ t('auth.google') }}</button>
    </form>
  </div>
</template>
