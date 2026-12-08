<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PermissionKind } from '@focus/capacitor-focus-blocker';
import PageHeading from '../components/PageHeading.vue';
import { isNative } from '../native/platform';
import { useAndroidBlocker } from '../native/useAndroidBlocker';

const { t } = useI18n();
const native = isNative();
const blocker = useAndroidBlocker();

onMounted(() => {
  if (native) void blocker.refresh();
});

interface Row {
  kind: Exclude<PermissionKind, 'appInfo'>;
  granted: boolean;
}
const rows = computed<Row[]>(() => [
  { kind: 'accessibility', granted: blocker.permissions.value.accessibility },
  { kind: 'usageAccess', granted: blocker.permissions.value.usageAccess },
  { kind: 'overlay', granted: blocker.permissions.value.overlay },
  { kind: 'notifications', granted: blocker.permissions.value.notifications },
  { kind: 'batteryOptimization', granted: blocker.permissions.value.batteryOptimization },
]);

const toggle = () => (blocker.enabled.value ? blocker.disable() : blocker.enable());
</script>

<template>
  <PageHeading>{{ t('android.title') }}</PageHeading>

  <p v-if="!native">{{ t('android.notAvailable') }}</p>

  <div v-else class="flex flex-col gap-6">
    <p>{{ t('android.intro') }}</p>
    <p class="rounded-lg border-2 border-border bg-surface-raised p-3">{{ t('android.disclosure') }}</p>
    <p v-if="blocker.ready.value && !blocker.nativeSignedIn.value" role="alert" class="font-semibold text-warning">
      <span aria-hidden="true">⚠ </span>{{ t('android.nativeSignedOut') }}
    </p>

    <ul class="flex flex-col gap-3">
      <li
        v-for="row in rows"
        :key="row.kind"
        class="flex flex-wrap items-center gap-3 rounded-lg border-2 border-border bg-surface-raised p-3"
      >
        <div class="min-w-48 flex-1">
          <p class="font-semibold">{{ t(`android.permission.${row.kind}.name`) }}</p>
          <p class="text-sm text-on-surface-muted">{{ t(`android.permission.${row.kind}.why`) }}</p>
          <p class="font-semibold" :class="row.granted ? 'text-success' : 'text-warning'">
            <span aria-hidden="true">{{ row.granted ? '✓' : '○' }}</span>
            {{ row.granted ? t('android.granted') : t('android.missing') }}
          </p>
        </div>
        <button
          v-if="!row.granted"
          type="button"
          class="btn"
          :aria-label="`${t('android.open')}: ${t(`android.permission.${row.kind}.name`)}`"
          @click="blocker.request(row.kind)"
        >
          {{ t('android.open') }}
        </button>
      </li>
    </ul>

    <div>
      <p class="mb-2 text-sm text-on-surface-muted">{{ t('android.restrictedHint') }}</p>
      <button type="button" class="btn" @click="blocker.request('appInfo')">{{ t('android.appInfo') }}</button>
    </div>

    <div class="flex flex-col gap-2">
      <p class="font-semibold">
        <span aria-hidden="true">{{ blocker.enabled.value ? '■' : '□' }}</span>
        {{ blocker.enabled.value ? t('android.running') : t('android.stopped') }}
      </p>
      <button
        type="button"
        class="btn btn-primary self-start"
        :disabled="!blocker.enabled.value && !blocker.canEnable.value"
        @click="toggle"
      >
        {{ blocker.enabled.value ? t('android.disable') : t('android.enable') }}
      </button>
      <p v-if="!blocker.enabled.value && !blocker.canEnable.value" class="text-sm text-on-surface-muted">
        {{ t('android.needsAccess') }}
      </p>
    </div>
  </div>
</template>
