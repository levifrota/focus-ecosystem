<script setup lang="ts">
import { onScopeDispose, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ChoiceGroup, LockPrompt } from '@focus/ui';
import {
  EMPTY_STANDING,
  createLock,
  parseDomainList,
  weakensStanding,
  type StandingBlock,
} from '@focus/core';
import { saveStanding, watchStanding } from '@focus/firebase';
import { db } from '../lib/firebase';
import { useAuthStore } from '../stores/auth';
import PasswordField from './PasswordField.vue';

const { t } = useI18n();
const auth = useAuthStore();

const current = shallowRef<StandingBlock>(EMPTY_STANDING);
let stopWatching: (() => void) | undefined;
watch(
  () => auth.uid,
  (uid) => {
    stopWatching?.();
    stopWatching = undefined;
    current.value = EMPTY_STANDING;
    if (uid) stopWatching = watchStanding(db, uid, (next) => (current.value = next));
  },
  { immediate: true },
);
onScopeDispose(() => stopWatching?.());

const domainsText = shallowRef('');
const mode = shallowRef<'strict' | 'mindful'>('strict');
watch(
  current,
  (next) => {
    domainsText.value = next.domains.join('\n');
    mode.value = next.mode;
  },
  { immediate: true },
);

/** Which action is waiting for the current password before it goes through. */
const step = shallowRef<'idle' | 'save' | 'change' | 'remove' | 'newPassword'>('idle');
const pending = shallowRef<StandingBlock | null>(null);
const invalid = shallowRef<string[]>([]);
const saved = shallowRef(false);
const saving = shallowRef(false);
const password = shallowRef('');
const confirmation = shallowRef('');
const passwordError = shallowRef<'tooShort' | 'mismatch' | null>(null);

const modeOptions = [
  { value: 'strict' as const, label: t('timer.blockMode.strict') },
  { value: 'mindful' as const, label: t('timer.blockMode.mindful') },
];

async function commit(next: StandingBlock) {
  if (!auth.uid) return;
  // Firestore can publish the local change before the write is acknowledged.
  saving.value = true;
  saved.value = false;
  try {
    await saveStanding(db, auth.uid, next);
    step.value = 'idle';
    pending.value = null;
    saved.value = true;
  } finally {
    saving.value = false;
  }
}

async function save() {
  saved.value = false;
  const parsed = parseDomainList(domainsText.value);
  invalid.value = parsed.invalid;
  if (parsed.invalid.length > 0) return;
  const next = { ...current.value, domains: parsed.domains, mode: mode.value, updatedAt: Date.now() };
  if (weakensStanding(current.value, next)) {
    pending.value = next;
    step.value = 'save';
  } else await commit(next);
}

async function setPassword() {
  passwordError.value = password.value.length < 4 ? 'tooShort' : password.value !== confirmation.value ? 'mismatch' : null;
  if (passwordError.value) return;
  const lock = await createLock(password.value, 'list');
  password.value = '';
  confirmation.value = '';
  await commit({ ...current.value, lock, updatedAt: Date.now() });
}

async function passwordAccepted() {
  if (step.value === 'save' && pending.value) await commit(pending.value);
  else if (step.value === 'remove') await commit({ ...current.value, lock: null, updatedAt: Date.now() });
  else if (step.value === 'change') step.value = 'newPassword';
}
</script>

<template>
  <fieldset class="panel flex min-w-0 flex-col gap-5" aria-labelledby="standing-title" :disabled="saving">
    <div>
      <h2 id="standing-title" class="text-xl font-bold">{{ t('standing.title') }}</h2>
      <p class="text-on-surface-muted">{{ t('standing.intro') }}</p>
    </div>

    <form class="flex flex-col gap-4" @submit.prevent="save">
      <div>
        <label for="standing-domains" class="field-label">{{ t('standing.sites') }}</label>
        <textarea
          id="standing-domains"
          v-model="domainsText"
          rows="4"
          class="field font-mono"
          aria-describedby="standing-hint standing-error"
        />
        <p id="standing-hint" class="text-sm text-on-surface-muted">{{ t('blocklists.domainHint') }}</p>
        <p id="standing-error" role="alert" class="font-semibold text-danger">
          <template v-if="invalid.length">
            <span aria-hidden="true">&#9888; </span>{{ t('blocklists.invalid', { list: invalid.join(', ') }) }}
          </template>
        </p>
      </div>
      <ChoiceGroup v-model="mode" :legend="t('standing.howToBlock')" :options="modeOptions" />
      <button v-if="step !== 'save'" type="submit" class="btn btn-primary">{{ t('standing.save') }}</button>
      <p v-if="saved" role="status" class="font-semibold text-success">
        <span aria-hidden="true">&#10003; </span>{{ t('standing.saved') }}
      </p>
    </form>

    <LockPrompt
      v-if="step === 'save' && current.lock"
      :lock="current.lock"
      @confirm="passwordAccepted"
      @cancel="step = 'idle'"
    />

    <section class="flex flex-col gap-3" aria-labelledby="standing-password">
      <h3 id="standing-password" class="text-lg font-bold">{{ t('standing.password.title') }}</h3>

      <template v-if="!current.lock || step === 'newPassword'">
        <p class="text-on-surface-muted">{{ t('standing.password.intro') }}</p>
        <PasswordField v-model="password" :label="t('standing.password.new')" :minlength="4" autocomplete="new-password" />
        <PasswordField v-model="confirmation" :label="t('standing.password.confirm')" :minlength="4" autocomplete="new-password" />
        <p v-if="passwordError" role="alert" class="font-semibold text-danger">
          <span aria-hidden="true">&#9888; </span>{{ t(`timer.lock.${passwordError}`) }}
        </p>
        <button type="button" class="btn btn-primary self-start" @click="setPassword">{{ t('standing.password.set') }}</button>
      </template>

      <template v-else>
        <p class="text-on-surface-muted">{{ t('standing.password.on') }}</p>
        <LockPrompt
          v-if="step === 'change' || step === 'remove'"
          :lock="current.lock"
          @confirm="passwordAccepted"
          @cancel="step = 'idle'"
        />
        <div v-else class="flex flex-wrap gap-3">
          <button type="button" class="btn" @click="step = 'change'">{{ t('standing.password.change') }}</button>
          <button type="button" class="btn btn-danger" @click="step = 'remove'">{{ t('standing.password.remove') }}</button>
        </div>
      </template>
    </section>
  </fieldset>
</template>
