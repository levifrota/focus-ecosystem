<script setup lang="ts" generic="T extends string">
import { useId } from 'vue';

export interface ChoiceOption<V extends string> {
  value: V;
  label: string;
  /** Optional color preview; selection is always also shown by a check mark and border weight. */
  swatch?: string;
}

const { legend, options } = defineProps<{
  legend: string;
  options: ChoiceOption<T>[];
}>();

const model = defineModel<T>({ required: true });
const name = useId();
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="mb-2 text-sm font-semibold text-on-surface-muted">{{ legend }}</legend>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-2">
      <label
        v-for="option in options"
        :key="option.value"
        class="relative flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border-2 border-border bg-surface-raised px-4 py-2 font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-on-accent has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring"
      >
        <input
          v-model="model"
          type="radio"
          :name="name"
          :value="option.value"
          class="peer sr-only"
        />
        <span
          v-if="option.swatch"
          class="size-5 shrink-0 rounded-full border-2 border-current"
          :style="{ backgroundColor: option.swatch }"
          aria-hidden="true"
        />
        <span class="flex-1">{{ option.label }}</span>
        <span class="hidden font-bold peer-checked:inline" aria-hidden="true">✓</span>
      </label>
    </div>
  </fieldset>
</template>
