<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRouter } from 'vue-router';
import PageHeading from '../components/PageHeading.vue';
import PasswordField from '../components/PasswordField.vue';
import GoogleButton from '../components/GoogleButton.vue';
import { useAuthStore } from '../stores/auth';

const { t } = useI18n();
const auth = useAuthStore();
const router = useRouter();

const email = shallowRef('');
const password = shallowRef('');
const busy = shallowRef(false);

auth.clearError();

async function run(action: () => Promise<boolean>) {
  busy.value = true;
  const ok = await action();
  busy.value = false;
  if (ok) await router.replace({ name: 'timer' });
}
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col gap-6">
    <PageHeading class="!mb-0">{{ t('auth.signIn') }}</PageHeading>

    <form class="flex flex-col gap-4" @submit.prevent="run(() => auth.signIn(email, password))">
      <div>
        <label for="email" class="field-label">{{ t('auth.email') }}</label>
        <input id="email" v-model="email" type="email" autocomplete="email" required class="field" />
      </div>
      <PasswordField v-model="password" :label="t('auth.password')" autocomplete="current-password" />

      <p v-if="auth.failed" role="alert" class="font-semibold text-danger">
        <span aria-hidden="true">&#9888; </span>{{ t(auth.errorKey) }}
      </p>

      <button type="submit" class="btn btn-primary min-h-14 text-lg" :disabled="busy">{{ t('auth.signIn') }}</button>
      <RouterLink :to="{ name: 'forgot-password' }" class="link self-center">{{ t('auth.forgotLink') }}</RouterLink>
    </form>

    <p class="text-center text-on-surface-muted">{{ t('auth.or') }}</p>

    <GoogleButton :disabled="busy" @click="run(() => auth.signInWithGoogle())" />

    <p class="text-center">
      {{ t('auth.noAccount') }}
      <RouterLink :to="{ name: 'sign-up' }" class="link">{{ t('auth.signUp') }}</RouterLink>
    </p>
  </div>
</template>
