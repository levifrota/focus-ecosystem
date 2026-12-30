<script setup lang="ts">
import { computed, onMounted, shallowRef, watch, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { ChoiceGroup, FocusDial, LockPrompt } from '@focus/ui';
import type { BlockMode, LockScope, SessionMode } from '@focus/core';
import { countEnforcingDevices, createLock, isLockActive } from '@focus/core';
import PageHeading from '../components/PageHeading.vue';
import PasswordField from '../components/PasswordField.vue';
import TodayHabits from '../components/TodayHabits.vue';
import { useUserCollection } from '../composables/useUserCollection';
import { isNative } from '../native/platform';
import { useAndroidBlocker } from '../native/useAndroidBlocker';
import { useFocusStore } from '../stores/focus';

const { t } = useI18n();
const focus = useFocusStore();
const { items: blocklists, loading: listsLoading } = useUserCollection<{
  name: string;
  domains: string[];
  androidPackages: string[];
}>('blocklists', 'createdAt');
const { items: devices } = useUserCollection<{ enforcing: boolean; lastSeenAt: number }>('devices', 'lastSeenAt');
const blockingDevices = computed(() => countEnforcingDevices(devices.value, Date.now()));

const native = isNative();
const blocker = useAndroidBlocker();
onMounted(() => {
  if (native) void blocker.refresh();
});
const needsSetup = computed(() => native && blocker.ready.value && !blocker.enabled.value);

const mode = shallowRef<SessionMode>('pomodoro');
const durationMinutes = shallowRef(focus.timerConfig.focusMs / 60_000);
function resetDuration() {
  durationMinutes.value = (mode.value === 'deepWork' ? focus.timerConfig.deepWorkMs : focus.timerConfig.focusMs) / 60_000;
}
watch(mode, resetDuration);
watch(() => focus.session.status, (status, previous) => {
  if (status === 'idle' && previous !== 'idle') resetDuration();
});
const maxDuration = computed(() => mode.value === 'deepWork' ? 480 : 180);
const validDuration = computed(() =>
  Number.isInteger(durationMinutes.value) && durationMinutes.value >= 1 && durationMinutes.value <= maxDuration.value,
);
const lockEnabled = shallowRef(false);
const lockScope = shallowRef<LockScope>('list');
const lockPassword = shallowRef('');
const lockConfirm = shallowRef('');
const lockError = shallowRef<'tooShort' | 'mismatch' | null>(null);
const blocksSomething = computed(() => lockEnabled.value || focus.blockMode !== 'off');
const needsList = computed(() => blocksSomething.value && !(lockEnabled.value && lockScope.value === 'all'));
const plannedList = computed(() => blocklists.value.find((l) => l.id === focus.blocklistId) ?? null);
const activeList = computed(() => blocklists.value.find((l) => l.id === focus.session.blocklistId) ?? null);

// A session with blocking on but no list would block nothing, so always have one selected.
watchEffect(() => {
  if (!blocksSomething.value || listsLoading.value || plannedList.value) return;
  focus.blocklistId = blocklists.value[0]?.id ?? null;
});
const canStart = computed(() => focus.loaded && validDuration.value && (!needsList.value || plannedList.value !== null));
const isIdle = computed(() => focus.session.status === 'idle');

const modeOptions = computed(() => [
  { value: 'pomodoro' as SessionMode, label: t('timer.mode.pomodoro') },
  { value: 'deepWork' as SessionMode, label: t('timer.mode.deepWork') },
]);
const scopeOptions = computed(() =>
  (['list', 'all'] as LockScope[]).map((value) => ({ value, label: t(`timer.lock.scope.${value}`) })),
);

async function submit() {
  if (!canStart.value) return;
  let lock = null;
  if (lockEnabled.value) {
    lockError.value = lockPassword.value.length < 4 ? 'tooShort' : lockPassword.value !== lockConfirm.value ? 'mismatch' : null;
    if (lockError.value) return;
    lock = await createLock(lockPassword.value, lockScope.value);
  }
  const durationKey = mode.value === 'deepWork' ? 'deepWorkMs' : 'focusMs';
  await focus.start(mode.value, null, lock, { ...focus.timerConfig, [durationKey]: durationMinutes.value * 60_000 });
  lockPassword.value = '';
  lockConfirm.value = '';
}

const locked = computed(() => isLockActive(focus.session));
const pending = shallowRef<'pause' | 'stop' | null>(null);

function request(action: 'pause' | 'stop') {
  if (locked.value) pending.value = action;
  else void focus[action]();
}

function confirmPending() {
  const action = pending.value;
  pending.value = null;
  if (action) void focus[action]();
}

const blockOptions = computed(() =>
  (['strict', 'mindful', 'off'] as BlockMode[]).map((value) => ({
    value,
    label: t(`timer.blockMode.${value}`),
  })),
);
</script>

<template>
  <PageHeading class="sr-only">{{ t('timer.title') }}</PageHeading>

  <div class="flex flex-col items-center gap-6">
    <RouterLink
      v-if="needsSetup"
      :to="{ name: 'android' }"
      class="panel flex w-full items-center gap-3 font-semibold"
    >
      <span class="text-warning" aria-hidden="true">⚠</span>
      <span class="flex-1">{{ t('android.setupBanner') }}</span>
      <span class="link">{{ t('android.setupAction') }}</span>
    </RouterLink>

    <FocusDial
      :remaining-ms="focus.remainingMs"
      :planned-ms="focus.session.plannedPhaseMs"
      :status="focus.session.status"
      :phase="focus.session.phase"
    />

    <div class="flex flex-col items-center gap-1 text-center">
      <p v-if="!isIdle && focus.session.mode === 'pomodoro'" class="text-on-surface-muted">
        {{ t('timer.cycle', { current: focus.session.cycleIndex, total: focus.session.cyclesPlanned }) }}
      </p>
      <p class="font-semibold">
        <span aria-hidden="true" class="mr-1.5">{{ focus.blocking ? '\u25a0' : '\u25a1' }}</span>
        <template v-if="focus.blocking && activeList">{{ t('timer.blocking.on', { name: activeList.name }) }}</template>
        <template v-else-if="focus.blocking">{{ t('timer.blocking.noList') }}</template>
        <template v-else-if="isIdle && !blocksSomething">{{ t('timer.blocking.planOff') }}</template>
        <template v-else-if="isIdle && plannedList">
          {{ t('timer.blocking.plan', { name: plannedList.name, domains: plannedList.domains.length, apps: plannedList.androidPackages.length }) }}
        </template>
        <template v-else>{{ t('timer.blocking.inactive') }}</template>
      </p>
      <p v-if="!isIdle && blockingDevices > 0" class="text-on-surface-muted">
        {{ t('timer.devices', blockingDevices) }}
      </p>
    </div>

    <p v-if="focus.error" role="alert" class="panel w-full font-semibold text-danger">
      <span aria-hidden="true">⚠ </span>
      {{ t(`timer.errors.${focus.error}`) }}
    </p>

    <form v-if="isIdle" class="flex w-full flex-col gap-5" @submit.prevent="submit">
      <ChoiceGroup v-model="mode" :legend="t('timer.mode.label')" :options="modeOptions" />
      <div>
        <label for="session-duration" class="field-label">{{ t('timer.duration') }}</label>
        <input id="session-duration" v-model.number="durationMinutes" type="number" min="1" :max="maxDuration" step="1" required class="field" />
        <p class="text-sm text-on-surface-muted">{{ t('timer.durationHint', { max: maxDuration }) }}</p>
      </div>
      <ChoiceGroup v-if="!lockEnabled" v-model="focus.blockMode" :legend="t('timer.blockMode.label')" :options="blockOptions" />
      <div v-if="needsList">
        <label for="blocklist" class="field-label">{{ t('timer.blocklist.label') }}</label>
        <p v-if="!listsLoading && blocklists.length === 0" class="panel text-on-surface-muted">
          {{ t('timer.blocklist.required') }}
          <RouterLink :to="{ name: 'blocklists' }" class="link">{{ t('timer.blocklist.create') }}</RouterLink>
        </p>
        <select v-else id="blocklist" v-model="focus.blocklistId" class="field">
          <option v-for="list in blocklists" :key="list.id" :value="list.id">{{ list.name }}</option>
        </select>
      </div>
      <div class="panel flex flex-col gap-4">
        <label class="flex items-center gap-3 font-semibold">
          <input v-model="lockEnabled" type="checkbox" class="size-6 accent-(--accent)" />
          {{ t('timer.lock.toggle') }}
        </label>
        <p class="text-sm text-on-surface-muted">{{ t('timer.lock.help') }}</p>
        <template v-if="lockEnabled">
          <ChoiceGroup v-model="lockScope" :legend="t('timer.lock.scope.label')" :options="scopeOptions" />
          <p class="text-sm text-on-surface-muted">{{ t('timer.lock.scopeHint') }}</p>
          <PasswordField
            v-model="lockPassword"
            :label="t('timer.lock.password')"
            :hint="t('timer.lock.passwordHint')"
            :minlength="4"
            autocomplete="new-password"
          />
          <PasswordField v-model="lockConfirm" :label="t('timer.lock.confirm')" :minlength="4" autocomplete="new-password" />
          <p v-if="lockError" role="alert" class="font-semibold text-danger">
            <span aria-hidden="true">&#9888; </span>{{ t(`timer.lock.${lockError}`) }}
          </p>
        </template>
      </div>
      <button type="submit" class="btn btn-primary min-h-14 w-full text-lg" :disabled="!canStart">
        {{ t('timer.start') }}
      </button>
    </form>

    <template v-else>
      <p v-if="locked" class="panel w-full font-semibold">
        <span aria-hidden="true">&#128274; </span>{{ t('timer.lock.active') }}
      </p>
      <LockPrompt v-if="pending && focus.session.lock" :lock="focus.session.lock" @confirm="confirmPending" @cancel="pending = null" />
      <div v-else class="flex w-full gap-3">
      <button v-if="focus.session.status === 'running'" type="button" class="btn btn-primary min-h-14 flex-1 text-lg" @click="request('pause')">
        {{ t('timer.pause') }}
      </button>
      <button v-else type="button" class="btn btn-primary min-h-14 flex-1 text-lg" @click="focus.resume()">
        {{ t('timer.resume') }}
      </button>
      <button type="button" class="btn btn-danger min-h-14 flex-1 text-lg" @click="request('stop')">{{ t('timer.stop') }}</button>
      </div>
    </template>

    <TodayHabits />
  </div>
</template>
