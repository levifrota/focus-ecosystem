<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import PageHeading from '../components/PageHeading.vue';
import { useAuthStore } from '../stores/auth';

const { t } = useI18n();
const auth = useAuthStore();

const email = shallowRef('');
const busy = shallowRef(false);
const sent = shallowRef(false);

auth.clearError();

async function submit() {
  busy.value = true;
  sent.value = false;
  sent.value = await auth.resetPassword(email.value);
  busy.value = false;
}
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col gap-6">
    <PageHeading class="!mb-0">{{ t('auth.forgotTitle') }}</PageHeading>
    <p class="text-on-surface-muted">{{ t('auth.forgotIntro') }}</p>

    <form class="flex flex-col gap-4" @submit.prevent="submit">
      <div>
        <label for="email" class="field-label">{{ t('auth.email') }}</label>
        <input id="email" v-model="email" type="email" autocomplete="email" required class="field" />
      </div>

      <p v-if="auth.failed" role="alert" class="font-semibold text-danger">
        <span aria-hidden="true">&#9888; </span>{{ t(auth.errorKey) }}
      </p>
      <p v-if="sent" role="status" class="panel font-semibold text-success">
        <span aria-hidden="true">&#10003; </span>{{ t('auth.forgotSent') }}
      </p>

      <button type="submit" class="btn btn-primary min-h-14 text-lg" :disabled="busy">{{ t('auth.forgotSubmit') }}</button>
    </form>

    <RouterLink :to="{ name: 'sign-in' }" class="link self-center">{{ t('auth.backToSignIn') }}</RouterLink>
  </div>
</template>
