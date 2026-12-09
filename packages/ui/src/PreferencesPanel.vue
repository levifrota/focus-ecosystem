<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { LOCALE_NAMES, SUPPORTED_LOCALES } from '@focus/i18n';
import { FONT_SCALES, THEMES, THEME_IDS } from '@focus/ui-tokens';
import ChoiceGroup from './ChoiceGroup.vue';
import { usePreferencesStore } from './preferencesStore';
import type { Preferences } from './preferences';

const { t } = useI18n();
const preferences = usePreferencesStore();

const locale = computed({
  get: () => preferences.prefs.locale,
  set: (value) => preferences.update({ locale: value }),
});
const theme = computed({
  get: () => preferences.prefs.theme,
  set: (value) => preferences.update({ theme: value }),
});
const fontScale = computed({
  get: () => preferences.prefs.fontScale,
  set: (value) => preferences.update({ fontScale: value }),
});
const announceEveryMin = computed({
  get: () => preferences.prefs.announceEveryMin,
  set: (value: number) => preferences.update({ announceEveryMin: value }),
});

const localeOptions = SUPPORTED_LOCALES.map((value) => ({ value, label: LOCALE_NAMES[value] }));
const themeOptions = computed(() => [
  { value: 'system' as Preferences['theme'], label: t('settings.theme.system') },
  ...THEME_IDS.map((id) => ({
    value: id as Preferences['theme'],
    label: t(`settings.theme.${id}`),
    swatch: THEMES[id].accent,
  })),
]);
const fontOptions = computed(() =>
  (Object.keys(FONT_SCALES) as Array<keyof typeof FONT_SCALES>).map((value) => ({
    value,
    label: t(`settings.fontScale.${value}`),
  })),
);
const announceOptions = [0, 1, 5, 10, 15];
</script>

<template>
  <div class="flex flex-col gap-8">
    <ChoiceGroup v-model="locale" :legend="t('settings.language')" :options="localeOptions" />
    <ChoiceGroup v-model="theme" :legend="t('settings.theme.label')" :options="themeOptions" />
    <ChoiceGroup v-model="fontScale" :legend="t('settings.fontScale.label')" :options="fontOptions" />
    <div>
      <label for="announce" class="mb-1 block text-sm font-semibold text-on-surface-muted">
        {{ t('settings.announcements.label') }}
      </label>
      <select id="announce" v-model.number="announceEveryMin" class="field max-w-xs">
        <option v-for="minutes in announceOptions" :key="minutes" :value="minutes">
          {{ minutes === 0 ? t('settings.announcements.never') : t('settings.announcements.every', { minutes }) }}
        </option>
      </select>
    </div>
  </div>
</template>
