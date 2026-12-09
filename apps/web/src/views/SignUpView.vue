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
const confirm = shallowRef('');
const busy = shallowRef(false);
const mismatch = shallowRef(false);

auth.clearError();

async function run(action: () => Promise<boolean>) {
  busy.value = true;
  const ok = await action();
  busy.value = false;
  if (ok) await router.replace({ name: 'timer' });
}

function submit() {
  mismatch.value = password.value !== confirm.value;
  if (mismatch.value) return;
  void run(() => auth.signUp(email.value, password.value));
}
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col gap-6">
    <PageHeading class="!mb-0">{{ t('auth.createTitle') }}</PageHeading>

    <form class="flex flex-col gap-4" @submit.prevent="submit">
      <div>
        <label for="email" class="field-label">{{ t('auth.email') }}</label>
        <input id="email" v-model="email" type="email" autocomplete="email" required class="field" />
      </div>
      <PasswordField
        v-model="password"
        :label="t('auth.password')"
        :hint="t('auth.passwordHint')"
        autocomplete="new-password"
      />
      <PasswordField v-model="confirm" :label="t('auth.confirmPassword')" autocomplete="new-password" />

      <p v-if="mismatch" role="alert" class="font-semibold text-danger">
        <span aria-hidden="true">&#9888; </span>{{ t('auth.errors.mismatch') }}
      </p>
      <p v-else-if="auth.failed" role="alert" class="font-semibold text-danger">
        <span aria-hidden="true">&#9888; </span>{{ t(auth.errorKey) }}
      </p>

      <button type="submit" class="btn btn-primary min-h-14 text-lg" :disabled="busy">{{ t('auth.createSubmit') }}</button>
    </form>

    <p class="text-center text-on-surface-muted">{{ t('auth.or') }}</p>

    <GoogleButton :disabled="busy" @click="run(() => auth.signInWithGoogle())" />

    <p class="text-center">
      {{ t('auth.haveAccount') }}
      <RouterLink :to="{ name: 'sign-in' }" class="link">{{ t('auth.signIn') }}</RouterLink>
    </p>
  </div>
</template>
