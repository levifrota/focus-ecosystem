<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { FocusBlocker, type PermissionKind } from '@focus/capacitor-focus-blocker';
import AppPicker from '../components/AppPicker.vue';
import PageHeading from '../components/PageHeading.vue';
import { isNative } from '../native/platform';
import { useAndroidBlocker } from '../native/useAndroidBlocker';

const { t } = useI18n();
const native = isNative();
const blocker = useAndroidBlocker();

const mindfulApps = shallowRef<string[]>([]);
const lockApps = shallowRef<string[]>([]);
const appListsLoaded = shallowRef(false);

onMounted(async () => {
  if (!native) return;
  void blocker.refresh();
  mindfulApps.value = (await FocusBlocker.getMindfulApps()).packages;
  lockApps.value = (await FocusBlocker.getLockAllowedApps()).packages;
  appListsLoaded.value = true;
});

watch(mindfulApps, (packages) => {
  if (appListsLoaded.value) void FocusBlocker.setMindfulApps({ packages: [...packages] });
});
watch(lockApps, (packages) => {
  if (appListsLoaded.value) void FocusBlocker.setLockAllowedApps({ packages: [...packages] });
});

interface Row {
  kind: Exclude<PermissionKind, 'appInfo'>;
  granted: boolean;
  badge?: 'recommended' | 'optional';
}
// Banking apps refuse to run while an accessibility service is on, so usage access leads and accessibility is opt-in.
const rows = computed<Row[]>(() => [
  { kind: 'usageAccess', granted: blocker.permissions.value.usageAccess, badge: 'recommended' },
  { kind: 'overlay', granted: blocker.permissions.value.overlay },
  { kind: 'notifications', granted: blocker.permissions.value.notifications },
  { kind: 'batteryOptimization', granted: blocker.permissions.value.batteryOptimization },
  { kind: 'accessibility', granted: blocker.permissions.value.accessibility, badge: 'optional' },
]);
// Granted access stays reachable: accessibility is what upsets banking apps, and some banks also require revoking others.
function actionKey(row: Row) {
  if (!row.granted) return 'android.open';
  return row.kind === 'accessibility' ? 'android.turnOff' : 'android.manage';
}

const toggle = () => (blocker.enabled.value ? blocker.disable() : blocker.enable());
</script>

<template>
  <PageHeading>{{ t('android.title') }}</PageHeading>

  <p v-if="!native">{{ t('android.notAvailable') }}</p>

  <div v-else class="flex flex-col gap-6">
    <p>{{ t('android.intro') }}</p>
    <p class="panel">{{ t('android.disclosure') }}</p>
    <p v-if="blocker.ready.value && !blocker.nativeSignedIn.value" role="alert" class="font-semibold text-warning">
      <span aria-hidden="true">⚠ </span>{{ t('android.nativeSignedOut') }}
    </p>

    <p v-if="blocker.permissions.value.accessibility" role="alert" class="panel font-semibold text-warning">
      <span aria-hidden="true">⚠ </span
      >{{ blocker.permissions.value.usageAccess ? t('android.accessibilityWarning') : t('android.accessibilityWarningNeedsUsage') }}
    </p>

    <ul>
      <li v-for="row in rows" :key="row.kind" class="row">
        <div class="min-w-0 flex-1 basis-48">
          <p class="font-semibold">
            {{ t(`android.permission.${row.kind}.name`) }}
            <span v-if="row.badge" class="text-sm font-normal text-on-surface-muted">({{ t(`android.${row.badge}`) }})</span>
          </p>
          <p class="text-sm text-on-surface-muted">{{ t(`android.permission.${row.kind}.why`) }}</p>
          <p class="font-semibold" :class="row.granted ? 'text-success' : 'text-warning'">
            <span aria-hidden="true">{{ row.granted ? '✓' : '○' }}</span>
            {{ row.granted ? t('android.granted') : t('android.missing') }}
          </p>
        </div>
        <button
          type="button"
          class="btn"
          :aria-label="`${t(actionKey(row))}: ${t(`android.permission.${row.kind}.name`)}`"
          @click="blocker.request(row.kind)"
        >
          {{ t(actionKey(row)) }}
        </button>
      </li>
    </ul>

    <section class="panel flex flex-col gap-2" aria-labelledby="bank-compatibility">
      <h2 id="bank-compatibility" class="text-xl font-bold">{{ t('android.bank.title') }}</h2>
      <p>{{ t('android.bank.instructions') }}</p>
      <p>{{ t('android.bank.limitations') }}</p>
    </section>

    <section class="flex flex-col gap-3" aria-labelledby="mindful-apps">
      <h2 id="mindful-apps" class="text-xl font-bold">{{ t('android.mindful.title') }}</h2>
      <p class="text-on-surface-muted">{{ t('android.mindful.intro') }}</p>
      <AppPicker v-model="mindfulApps" :legend="t('android.mindful.title')" />
    </section>

    <section class="flex flex-col gap-3" aria-labelledby="lock-apps">
      <h2 id="lock-apps" class="text-xl font-bold">{{ t('android.lockApps.title') }}</h2>
      <p class="text-on-surface-muted">{{ t('android.lockApps.intro') }}</p>
      <AppPicker v-model="lockApps" :legend="t('android.lockApps.title')" />
    </section>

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
