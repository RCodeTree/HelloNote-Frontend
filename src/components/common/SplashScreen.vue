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
  /* 跟随当前主题：默认即设备系统主题，避免刷新时整屏闪黑、
     让浅色用户误以为主题被「主动撤回深色」。 */
  background: var(--bg-primary);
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
  color: var(--text-primary);
  gap: 12px;
}

.splash__logo :deep(.app-logo__mark) {
  width: 38px;
  height: 38px;
  color: var(--accent-primary);
}

.splash__logo :deep(.app-logo__text) {
  font-size: 26px;
  letter-spacing: 0.01em;
}

.splash__progress {
  position: absolute;
  bottom: 12%;
  left: 50%;
  width: 88px;
  height: 1px;
  background: color-mix(in srgb, var(--accent-primary) 65%, transparent);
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
  .splash__progress {
    animation-duration: 180ms;
    animation-timing-function: linear;
  }

  .splash__logo {
    opacity: 1;
    transform: none;
  }
}
</style>
