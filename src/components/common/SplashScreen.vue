<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import AppLogo from './AppLogo.vue'

const props = withDefaults(defineProps<{ duration?: number }>(), { duration: 2400 })
const emit = defineEmits<{ finished: [] }>()

let finishTimer: ReturnType<typeof setTimeout> | null = null

function finish(): void {
  if (finishTimer !== null) {
    clearTimeout(finishTimer)
    finishTimer = null
  }
  emit('finished')
}

onMounted(() => {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  finishTimer = setTimeout(finish, reduced ? 180 : props.duration)
})

onBeforeUnmount(() => {
  if (finishTimer !== null) clearTimeout(finishTimer)
})
</script>

<template>
  <div class="splash" role="status" aria-live="polite" aria-label="Hello!Note 正在启动" @click="finish">
    <div class="splash__content">
      <div class="splash__logo">
        <AppLogo :show-text="true" />
      </div>
      <div class="splash__taglines">
        <p class="splash__tagline splash__tagline--en">A quiet place for your thoughts.</p>
        <p class="splash__tagline splash__tagline--cn">一处安静的地方，安放你的想法。</p>
      </div>
    </div>
    <span class="splash__progress" aria-hidden="true" />
  </div>
</template>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0e0e0d;
  animation: splash-exit 2400ms var(--ease-standard, ease) both;
}

.splash__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-6);
  transform: translateY(6px);
  animation:
    splash-content-in 2400ms var(--ease-standard, ease) both,
    splash-content-out 2400ms var(--ease-standard, ease) both;
}

.splash__logo {
  opacity: 0;
  transform: scale(0.94);
  animation: splash-logo-in 2400ms var(--ease-standard, ease) both;
}

.splash__logo :deep(.app-logo) {
  color: #f1eee6;
  gap: 12px;
}

.splash__logo :deep(.app-logo__mark) {
  width: 38px;
  height: 38px;
  color: #b49a6b;
}

.splash__logo :deep(.app-logo__text) {
  font-size: 26px;
  letter-spacing: 0.01em;
}

.splash__taglines {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  opacity: 0;
  animation: splash-tagline-in 2400ms var(--ease-standard, ease) both;
}

.splash__tagline {
  margin: 0;
  text-align: center;
}

.splash__tagline--en {
  color: #b49a6b;
  font-family: var(--font-mono, monospace);
  font-size: 13px;
  letter-spacing: 0.08em;
}

.splash__tagline--cn {
  color: #a8a69d;
  font-family: var(--font-body, sans-serif);
  font-size: 13px;
}

.splash__progress {
  position: absolute;
  bottom: 12%;
  left: 50%;
  width: 88px;
  height: 1px;
  background: rgba(180, 154, 107, 0.65);
  transform: translateX(-50%) scaleX(0);
  animation: splash-progress 2400ms var(--ease-standard, ease) both;
}

@keyframes splash-exit {
  0%,
  82% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes splash-content-in {
  0% {
    transform: translateY(8px);
  }
  45%,
  100% {
    transform: translateY(0);
  }
}

@keyframes splash-content-out {
  0%,
  84% {
    transform: translateY(0);
  }
  100% {
    transform: translateY(-6px);
  }
}

@keyframes splash-logo-in {
  0% {
    opacity: 0;
    transform: scale(0.94);
  }
  38%,
  84% {
    opacity: 1;
    transform: scale(1);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes splash-tagline-in {
  0%,
  34% {
    opacity: 0;
    transform: translateY(6px);
  }
  66%,
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes splash-progress {
  0%,
  24% {
    transform: translateX(-50%) scaleX(0);
  }
  72%,
  100% {
    transform: translateX(-50%) scaleX(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .splash,
  .splash__content,
  .splash__logo,
  .splash__taglines,
  .splash__progress {
    animation-duration: 180ms;
    animation-timing-function: linear;
  }

  .splash__logo,
  .splash__taglines {
    opacity: 1;
    transform: none;
  }
}
</style>
