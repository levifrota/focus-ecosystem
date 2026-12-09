<script setup lang="ts">
type Shape = { tag: 'path'; d: string } | { tag: 'circle'; cx: number; cy: number; r: number } | { tag: 'rect'; x: number; y: number; width: number; height: number; rx: number };

const path = (d: string): Shape => ({ tag: 'path', d });
const circle = (cx: number, cy: number, r: number): Shape => ({ tag: 'circle', cx, cy, r });

const ICONS = {
  timer: [circle(12, 13, 8), path('M12 9v4l2.5 2.5M9.5 2h5')],
  tasks: [path('M9 11.5l3 3 8-8.5'), path('M20 12.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9')],
  habits: [path('M17 2l4 4-4 4'), path('M3 11V10a4 4 0 0 1 4-4h14'), path('M7 22l-4-4 4-4'), path('M21 13v1a4 4 0 0 1-4 4H3')],
  blocklists: [path('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z')],
  insights: [path('M4 20V11M10 20V4M16 20v-7M22 20H2')],
  settings: [path('M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h-1'), circle(16, 6, 2), circle(10, 12, 2), circle(18, 18, 2)],
  android: [{ tag: 'rect', x: 7, y: 2, width: 10, height: 20, rx: 2.5 } as Shape, path('M10.5 18h3')],
  trash: [path('M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14')],
  check: [path('M5 12.5l5 5 9-11')],
  undo: [path('M3 7v6h6'), path('M3 13a9 9 0 1 0 3-7')],
  logout: [path('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9')],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

const { name } = defineProps<{ name: IconName }>();
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    class="shrink-0"
  >
    <component :is="shape.tag" v-for="(shape, i) in ICONS[name]" :key="i" v-bind="{ ...shape, tag: undefined }" />
  </svg>
</template>
