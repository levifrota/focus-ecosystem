<script setup lang="ts">
import { useAnnouncer } from './useAnnouncer';

const { polite, assertive } = useAnnouncer();
</script>

<template>
  <div class="sr-only">
    <div role="status" aria-live="polite" aria-atomic="true">{{ polite }}</div>
    <div role="alert" aria-live="assertive" aria-atomic="true">{{ assertive }}</div>
  </div>
</template>
