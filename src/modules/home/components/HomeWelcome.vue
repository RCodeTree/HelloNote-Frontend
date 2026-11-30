<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseButton from '@/components/common/BaseButton.vue'

const auth = useAuthStore()
const router = useRouter()
const { user } = storeToRefs(auth)

const displayName = computed(() => {
  const name = user.value?.displayName?.trim() || user.value?.username?.trim()
  return name || '欢迎回来'
})

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

const dateText = computed(() =>
  new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }),
)

function openCreate(): void {
  void router.push('/notes/new')
}

function openNotes(): void {
  void router.push('/notes')
}
</script>

<template>
  <section class="home-welcome glass-panel" aria-labelledby="home-welcome-title">
    <div class="home-welcome__copy">
      <p class="home-welcome__date">{{ dateText }}</p>
      <h1 id="home-welcome-title" class="home-welcome__title">
        {{ greeting }}，{{ displayName }}。
      </h1>
      <p class="home-welcome__prompt">今天有什么值得记录的事情？</p>
      <p class="home-welcome__note">从一段文字开始，慢慢整理属于自己的知识空间。</p>
    </div>

    <div class="home-welcome__actions">
      <BaseButton class="home-welcome__create" @click="openCreate">
        <AppIcon name="plus" :size="16" />
        创建笔记
      </BaseButton>
      <BaseButton variant="secondary" @click="openNotes">
        <AppIcon name="book-open" :size="16" />
        浏览全部笔记
      </BaseButton>
    </div>
  </section>
</template>

<style scoped>
.home-welcome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  padding: clamp(var(--space-6), 4vw, var(--space-10));
  border-radius: var(--radius-xl);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  box-shadow: var(--shadow-card);
}

.home-welcome__copy {
  min-width: 0;
}

.home-welcome__date {
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--accent-primary);
}

.home-welcome__title {
  margin-top: var(--space-3);
  font-family: var(--font-display);
  font-size: clamp(24px, 3.2vw, 38px);
  font-weight: 600;
  line-height: 1.25;
  color: var(--text-primary);
  overflow-wrap: anywhere;
}

.home-welcome__prompt {
  margin-top: var(--space-3);
  font-size: clamp(15px, 2vw, 18px);
  color: var(--text-secondary);
}

.home-welcome__note {
  margin-top: var(--space-2);
  font-size: 13px;
  color: var(--text-muted);
}

.home-welcome__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-3);
}

.home-welcome__create.base-button--primary {
  background: var(--accent-primary);
  border-color: var(--accent-primary);
  color: var(--accent-contrast, #fff);
}

@media (max-width: 900px) {
  .home-welcome {
    align-items: flex-start;
    flex-direction: column;
    gap: var(--space-6);
  }

  .home-welcome__actions {
    width: 100%;
  }
}

@media (max-width: 560px) {
  .home-welcome__actions {
    flex-direction: column;
    align-items: stretch;
  }

  .home-welcome__actions :deep(.base-button) {
    width: 100%;
  }
}
</style>
