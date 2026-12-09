<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Phase, SessionStatus } from '@focus/core';
import { formatClock } from './format';

const { remainingMs, plannedMs, status, phase } = defineProps<{
  remainingMs: number;
  plannedMs: number;
  status: SessionStatus;
  phase: Phase;
}>();

const { t } = useI18n();

const clock = computed(() => formatClock(remainingMs));
// Spoken label updates once per minute so assistive tech is not flooded by per-second changes.
const spokenLabel = computed(() => {
  const minuteMs = Math.ceil(remainingMs / 60_000) * 60_000;
  return `${t(`timer.phase.${phase}`)}. ${t('timer.remaining', { time: formatClock(minuteMs) })}`;
});

// Focus fills the vessel as time passes; a break drains it again, like the tide going out.
const level = computed(() => {
  if (status === 'idle' || plannedMs <= 0) return 0;
  const elapsed = Math.min(1, Math.max(0, 1 - remainingMs / plannedMs));
  return Math.round((phase === 'focus' ? elapsed : 1 - elapsed) * 1000) / 1000;
});

const glyph = computed(() => ({ idle: '○', running: '▶', paused: '⏸' })[status]);
const label = computed(() => (status === 'idle' ? t('timer.status.idle') : t(`timer.phase.${phase}`)));
const sub = computed(() => (status === 'idle' ? '' : t(`timer.status.${status}`)));
</script>

<template>
  <section
    class="dial"
    :aria-label="t('timer.title')"
    :data-level="level"
    :data-status="status"
    :style="{ '--lvl': level }"
  >
    <div class="dial-layer">
      <p class="dial-label">
        <span aria-hidden="true">{{ glyph }}</span>
        <span>{{ label }}</span>
        <span v-if="sub" class="dial-sub">{{ sub }}</span>
      </p>
      <div role="timer" :aria-label="spokenLabel" class="dial-clock">
        <span
          v-for="(char, i) in clock"
          :key="i"
          aria-hidden="true"
          :class="char === ':' ? 'dial-colon' : 'dial-digit'"
          >{{ char }}</span
        >
      </div>
    </div>

    <!-- A second copy in the inverted colors, revealed only below the waterline, keeps the text readable on both sides. -->
    <div class="dial-layer dial-water" aria-hidden="true">
      <p class="dial-label">
        <span>{{ glyph }}</span>
        <span>{{ label }}</span>
        <span v-if="sub" class="dial-sub">{{ sub }}</span>
      </p>
      <div class="dial-clock">
        <span v-for="(char, i) in clock" :key="i" :class="char === ':' ? 'dial-colon' : 'dial-digit'">{{ char }}</span>
      </div>
    </div>
  </section>
</template>

<style>
@property --lvl {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}
@property --wave-x {
  syntax: '<length>';
  inherits: false;
  initial-value: 0px;
}

.dial {
  --wave-h: 0.8rem;
  --wave-w: 10rem;
  --y: calc((1 - var(--lvl)) * 100cqh);
  position: relative;
  container-type: size;
  width: min(21rem, 82vw);
  aspect-ratio: 1;
  border: 0.2rem solid var(--border);
  border-radius: 50%;
  overflow: hidden;
  background: var(--surface-raised);
  color: var(--on-surface);
  transition: --lvl 1s linear;
}

.dial-layer {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
}

.dial-label {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  font-size: 1.05rem;
  font-weight: 600;
}
.dial-sub {
  opacity: 0.85;
}

.dial-clock {
  display: flex;
  font-size: 22cqw;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}
.dial-digit {
  display: inline-block;
  width: 0.62em;
  text-align: center;
}
.dial-colon {
  display: inline-block;
  width: 0.3em;
  text-align: center;
}

.dial-water {
  display: none;
  background: var(--accent);
  color: var(--on-accent);
}
@supports (mask-image: linear-gradient(#000, #000)) or (-webkit-mask-image: linear-gradient(#000, #000)) {
  .dial:not([data-level='0']) .dial-water {
    display: flex;
    mask:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 10' preserveAspectRatio='none'%3E%3Cpath d='M0 5 Q25 -1 50 5 T100 5 V10 H0 Z'/%3E%3C/svg%3E")
        repeat-x var(--wave-x) calc(var(--y) - var(--wave-h) / 2) / var(--wave-w) var(--wave-h),
      linear-gradient(#000 0 0) 0 calc(var(--y) + var(--wave-h) / 2) / 100% 100% no-repeat;
  }
  .dial[data-status='running'] .dial-water {
    animation: dial-drift 7s linear infinite;
  }
}

@keyframes dial-drift {
  to {
    --wave-x: var(--wave-w);
  }
}
</style>
