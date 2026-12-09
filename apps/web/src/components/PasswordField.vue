<script setup lang="ts">
import { shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';

const { label, autocomplete, hint = '', minlength = 6 } = defineProps<{
  label: string;
  autocomplete: 'current-password' | 'new-password';
  hint?: string;
  minlength?: number;
}>();

const model = defineModel<string>({ required: true });
const { t } = useI18n();
const id = useId();
const visible = shallowRef(false);
</script>

<template>
  <div>
    <label :for="id" class="field-label">{{ label }}</label>
    <div class="relative">
      <input
        :id="id"
        v-model="model"
        :type="visible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        :aria-describedby="hint ? `${id}-hint` : undefined"
        :minlength="minlength"
        required
        class="field pr-24"
      />
      <button
        type="button"
        class="btn btn-quiet absolute top-0 right-0 bottom-0 !min-h-0 rounded-l-none !px-4 text-sm"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        {{ visible ? t('auth.hidePassword') : t('auth.showPassword') }}
      </button>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="mt-1 text-sm text-on-surface-muted">{{ hint }}</p>
  </div>
</template>
