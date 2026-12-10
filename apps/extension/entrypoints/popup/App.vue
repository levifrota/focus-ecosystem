<script setup lang="ts">
import { browser } from 'wxt/browser';
import { computed, onScopeDispose, shallowRef, watch, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { createIdleSession, isLockActive, remainingMs, shouldBlock, type BlockMode, type SessionMode } from '@focus/core';
import { ChoiceGroup, LiveAnnouncer, LockPrompt, TimerDisplay, useAnnouncer, usePreferencesStore, useTimerAnnouncements } from '@focus/ui';
import { useProfilePreferences } from '../../lib/bootstrap';
import { send, useExtensionState } from '../../lib/useExtensionState';
import type { FailureReason } from '../../lib/messages';
import SignInForm from './SignInForm.vue';

const { t } = useI18n();
const state = useExtensionState();
const preferences = usePreferencesStore();
const { announce } = useAnnouncer();
useProfilePreferences(state);

const idle = createIdleSession('popup', Date.now());
const session = computed(() => state.value.session ?? idle);

const now = shallowRef(Date.now());
const ticker = setInterval(() => (now.value = Date.now()), 1000);
onScopeDispose(() => clearInterval(ticker));
watch(session, () => (now.value = Date.now()));

const remaining = computed(() => remainingMs(session.value, now.value));
const blocking = computed(() => shouldBlock(session.value, now.value));
const isIdle = computed(() => session.value.status === 'idle');

useTimerAnnouncements({
  session,
  loaded: computed(() => state.value.session !== null),
  remainingMs: remaining,
  everyMin: computed(() => preferences.prefs.announceEveryMin),
  say: (key, params, priority) =>
    announce(typeof params.count === 'number' ? t(key, params, params.count) : t(key, params), priority),
});

const mode = shallowRef<SessionMode>('pomodoro');
const blockMode = shallowRef<BlockMode>('strict');
const blocklistId = shallowRef<string | null>(null);
const failure = shallowRef<FailureReason | null>(null);

// Blocking with no list would block nothing, so keep one selected.
watchEffect(() => {
  const lists = state.value.blocklists;
  if (blockMode.value === 'off' || lists.some((l) => l.id === blocklistId.value)) return;
  blocklistId.value = lists[0]?.id ?? null;
});
const canStart = computed(() => blockMode.value === 'off' || blocklistId.value !== null);

const modeOptions = computed(() => [
  { value: 'pomodoro' as SessionMode, label: t('timer.mode.pomodoro') },
  { value: 'deepWork' as SessionMode, label: t('timer.mode.deepWork') },
]);
const blockOptions = computed(() =>
  (['strict', 'mindful', 'off'] as BlockMode[]).map((value) => ({ value, label: t(`timer.blockMode.${value}`) })),
);

async function act(request: Parameters<typeof send>[0]) {
  const result = await send(request);
  failure.value = result.ok ? null : result.reason;
}

const standingLock = computed(() => (state.value.standing.domains.length > 0 ? state.value.standing.lock : null));
const confirmingSignOut = shallowRef(false);
function signOut() {
  // Signing out would lift the always-on block, so the password guards it too.
  if (standingLock.value) confirmingSignOut.value = true;
  else void send({ type: 'sign-out' });
}

const locked = computed(() => isLockActive(session.value));
const pending = shallowRef<'pause' | 'stop' | null>(null);

function request(action: 'pause' | 'stop') {
  if (locked.value) pending.value = action;
  else void act({ type: action });
}

function confirmPending() {
  const action = pending.value;
  pending.value = null;
  if (action) void act({ type: action });
}

const start = () => act({ type: 'start', mode: mode.value, blockMode: blockMode.value, blocklistId: blocklistId.value });
const openOptions = () => browser.runtime.openOptionsPage();
</script>

<template>
  <main class="flex flex-col gap-4 p-4">
    <p v-if="!state.ready" role="status">{{ t('common.loading') }}</p>

    <SignInForm v-else-if="!state.signedIn" />

    <template v-else>
      <TimerDisplay :remaining-ms="remaining" :status="session.status" :phase="session.phase" />

      <p class="text-center font-semibold">
        <span aria-hidden="true">{{ blocking ? '■' : '□' }}</span>
        {{ state.enforcement.enforcing ? t('extension.blockingSites', state.enforcement.domains) : t('extension.notBlocking') }}
      </p>

      <p v-if="failure" role="alert" class="text-center font-semibold text-danger">
        <span aria-hidden="true">⚠ </span>
        {{ failure === 'auth' ? t('auth.error') : t(`timer.errors.${failure}`) }}
      </p>

      <form v-if="isIdle" class="flex flex-col gap-3" @submit.prevent="start">
        <ChoiceGroup v-model="mode" :legend="t('timer.mode.label')" :options="modeOptions" />
        <ChoiceGroup v-model="blockMode" :legend="t('timer.blockMode.label')" :options="blockOptions" />
        <div v-if="blockMode !== 'off'">
          <label for="blocklist" class="mb-1 block font-semibold">{{ t('timer.blocklist.label') }}</label>
          <p v-if="state.blocklists.length === 0" class="text-on-surface-muted">{{ t('timer.blocklist.required') }}</p>
          <select v-else id="blocklist" v-model="blocklistId" class="field">
            <option v-for="list in state.blocklists" :key="list.id" :value="list.id">{{ list.name }}</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary" :disabled="!canStart">{{ t('timer.start') }}</button>
      </form>

      <p v-else-if="locked && !pending" class="text-center font-semibold">
        <span aria-hidden="true">&#128274; </span>{{ t('timer.lock.active') }}
      </p>
      <LockPrompt v-if="!isIdle && pending && session.lock" :lock="session.lock" @confirm="confirmPending" @cancel="pending = null" />
      <div v-else-if="!isIdle" class="flex flex-wrap justify-center gap-3">
        <button v-if="session.status === 'running'" type="button" class="btn" @click="request('pause')">
          {{ t('timer.pause') }}
        </button>
        <button v-else type="button" class="btn btn-primary" @click="act({ type: 'resume' })">
          {{ t('timer.resume') }}
        </button>
        <button type="button" class="btn btn-danger" @click="request('stop')">{{ t('timer.stop') }}</button>
      </div>

      <footer class="flex flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-3 text-sm">
        <span class="text-on-surface-muted">{{ t('extension.signedInAs', { email: state.email ?? '' }) }}</span>
        <span class="flex gap-2">
          <button type="button" class="btn" @click="openOptions">{{ t('extension.openOptions') }}</button>
          <button type="button" class="btn" @click="signOut">{{ t('auth.signOut') }}</button>
        </span>
      </footer>
      <LockPrompt
        v-if="confirmingSignOut && standingLock"
        :lock="standingLock"
        @confirm="send({ type: 'sign-out' })"
        @cancel="confirmingSignOut = false"
      />
    </template>

    <LiveAnnouncer />
  </main>
</template>
