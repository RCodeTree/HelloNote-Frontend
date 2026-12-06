<script setup lang="ts">
import AppIcon, { type IconName } from '@/components/common/AppIcon.vue'

type ErrorTone = 'muted' | 'warning' | 'danger'

withDefaults(
  defineProps<{
    code: string
    title: string
    description: string
    hint?: string
    icon?: IconName
    tone?: ErrorTone
  }>(),
  {
    hint: '',
    icon: 'info',
    tone: 'muted',
  },
)
</script>

<template>
  <section class="error-state" :class="`error-state--${tone}`">
    <div class="error-state__card glass-panel">
      <p class="error-state__code" aria-hidden="true">{{ code }}</p>
      <div class="error-state__icon">
        <AppIcon :name="icon" :size="34" />
      </div>
      <h1 class="error-state__title">{{ title }}</h1>
      <p class="error-state__desc">{{ description }}</p>
      <p v-if="hint" class="error-state__hint">{{ hint }}</p>
      <div v-if="$slots.actions" class="error-state__actions">
        <slot name="actions" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.error-state {
  width: 100%;
  min-width: 0;
  min-height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4) 0 var(--space-6);
}

.error-state__card {
  width: 100%;
  max-width: 560px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: clamp(var(--space-6), 5vw, var(--space-12)) clamp(var(--space-4), 4vw, var(--space-10));
  border-radius: var(--radius-xl);
  text-align: center;
}

.error-state__code {
  margin: 0;
  font-family: var(--font-mono);
  font-size: clamp(52px, 12vw, 76px);
  line-height: 1;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  opacity: 0.32;
}

.error-state__icon {
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  flex-shrink: 0;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-default);
  background: var(--bg-secondary);
  color: var(--accent-primary);
}

.error-state--warning .error-state__icon {
  color: var(--accent-danger);
}

.error-state--danger .error-state__icon {
  color: var(--danger);
}

.error-state__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(22px, 5vw, 30px);
  line-height: 1.3;
  color: var(--text-primary);
}

.error-state__desc {
  margin: 0;
  max-width: 420px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--text-secondary);
}

.error-state__hint {
  margin: 0;
  max-width: 420px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-muted);
}

.error-state__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

@media (max-width: 480px) {
  .error-state {
    min-height: 56vh;
  }

  .error-state__icon {
    width: 60px;
    height: 60px;
  }

  .error-state__actions {
    width: 100%;
    flex-direction: column;
  }

  .error-state__actions > * {
    width: 100%;
  }
}
</style>
