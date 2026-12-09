<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { ChoiceGroup, FocusDial } from '@focus/ui';
import type { BlockMode, SessionMode } from '@focus/core';
import { countEnforcingDevices } from '@focus/core';
import PageHeading from '../components/PageHeading.vue';
import { useUserCollection } from '../composables/useUserCollection';
import { isNative } from '../native/platform';
import { useAndroidBlocker } from '../native/useAndroidBlocker';
import { useFocusStore } from '../stores/focus';

const { t } = useI18n();
const focus = useFocusStore();
const { items: blocklists } = useUserCollection<{ name: string }>('blocklists', 'createdAt');
const { items: devices } = useUserCollection<{ enforcing: boolean; lastSeenAt: number }>('devices', 'lastSeenAt');
const blockingDevices = computed(() => countEnforcingDevices(devices.value, Date.now()));

const native = isNative();
const blocker = useAndroidBlocker();
onMounted(() => {
  if (native) void blocker.refresh();
});
const needsSetup = computed(() => native && blocker.ready.value && !blocker.enabled.value);

const mode = shallowRef<SessionMode>('pomodoro');
const isIdle = computed(() => focus.session.status === 'idle');

const modeOptions = computed(() => [
  { value: 'pomodoro' as SessionMode, label: t('timer.mode.pomodoro') },
  { value: 'deepWork' as SessionMode, label: t('timer.mode.deepWork') },
]);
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
        <span aria-hidden="true">{{ focus.blocking ? '■' : '□' }}</span>
        {{ focus.blocking ? t('timer.blocking.active') : t('timer.blocking.inactive') }}
      </p>
      <p v-if="!isIdle && blockingDevices > 0" class="text-on-surface-muted">
        {{ t('timer.devices', blockingDevices) }}
      </p>
    </div>

    <p v-if="focus.error" role="alert" class="panel w-full font-semibold text-danger">
      <span aria-hidden="true">⚠ </span>
      {{ t(`timer.errors.${focus.error}`) }}
    </p>

    <form v-if="isIdle" class="flex w-full flex-col gap-5" @submit.prevent="focus.start(mode)">
      <ChoiceGroup v-model="mode" :legend="t('timer.mode.label')" :options="modeOptions" />
      <ChoiceGroup v-model="focus.blockMode" :legend="t('timer.blockMode.label')" :options="blockOptions" />
      <div v-if="focus.blockMode !== 'off'">
        <label for="blocklist" class="field-label">{{ t('timer.blocklist.label') }}</label>
        <select id="blocklist" v-model="focus.blocklistId" class="field">
          <option :value="null">{{ t('timer.blocklist.none') }}</option>
          <option v-for="list in blocklists" :key="list.id" :value="list.id">{{ list.name }}</option>
        </select>
      </div>
      <button type="submit" class="btn btn-primary min-h-14 w-full text-lg" :disabled="!focus.loaded">
        {{ t('timer.start') }}
      </button>
    </form>

    <div v-else class="flex w-full gap-3">
      <button v-if="focus.session.status === 'running'" type="button" class="btn btn-primary min-h-14 flex-1 text-lg" @click="focus.pause()">
        {{ t('timer.pause') }}
      </button>
      <button v-else type="button" class="btn btn-primary min-h-14 flex-1 text-lg" @click="focus.resume()">
        {{ t('timer.resume') }}
      </button>
      <button type="button" class="btn btn-danger min-h-14 flex-1 text-lg" @click="focus.stop()">{{ t('timer.stop') }}</button>
    </div>
  </div>
</template>
