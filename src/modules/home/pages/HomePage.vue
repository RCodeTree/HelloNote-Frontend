<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import HomeWelcome from '../components/HomeWelcome.vue'
import HomeSearch from '../components/HomeSearch.vue'
import HomeStatistics from '../components/HomeStatistics.vue'
import RecentNotes from '../components/RecentNotes.vue'
import PinnedNotes from '../components/PinnedNotes.vue'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const { isAuthenticated } = storeToRefs(auth)

function goLogin(): void {
  void router.push({ name: 'login', query: { redirect: route.fullPath } })
}
</script>

<template>
  <div class="home-page">
    <HomeWelcome />
    <HomeSearch />

    <template v-if="isAuthenticated">
      <HomeStatistics />

      <div class="home-page__content">
        <RecentNotes class="home-page__recent" />
        <aside class="home-page__aside">
          <PinnedNotes />
        </aside>
      </div>

      <section class="home-page__future glass-panel" aria-labelledby="home-future-title">
        <div class="home-page__future-icon" aria-hidden="true">
          <AppIcon name="sparkles" :size="22" />
        </div>
        <div>
          <p class="home-page__future-label">后续扩展区域</p>
          <h2 id="home-future-title" class="home-page__future-title">为知识整理留出空间</h2>
          <p class="home-page__future-desc">
            AI 总结、智能标签与语义搜索将在后续版本接入；当前版本只展示已经可用的真实能力。
          </p>
        </div>
      </section>
    </template>

    <section v-else class="home-page__login glass-panel">
      <div>
        <h2 class="home-page__login-title">登录后查看你的知识工作台</h2>
        <p class="home-page__login-desc">笔记统计、最近编辑与置顶内容都需要登录后才能读取。</p>
      </div>
      <BaseButton @click="goLogin">
        <AppIcon name="user" :size="16" />
        前往登录
      </BaseButton>
    </section>
  </div>
</template>

<style scoped>
.home-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  min-width: 0;
}

.home-page__content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 320px);
  gap: var(--space-6);
  align-items: start;
  min-width: 0;
}

.home-page__recent,
.home-page__aside {
  min-width: 0;
}

.home-page__future {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-5) var(--space-6);
  border-radius: var(--radius-xl);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  box-shadow: var(--shadow-card);
}

.home-page__future-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  color: var(--accent-primary);
}

.home-page__future-label {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--accent-primary);
}

.home-page__future-title {
  margin-top: 4px;
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
}

.home-page__future-desc {
  margin-top: 6px;
  max-width: 680px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
}

.home-page__login {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-5);
  flex-wrap: wrap;
  padding: var(--space-6);
  border-radius: var(--radius-xl);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  box-shadow: var(--shadow-card);
}

.home-page__login-title {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.home-page__login-desc {
  margin-top: 6px;
  font-size: 13px;
  color: var(--text-muted);
}

.home-page__login :deep(.base-button--primary) {
  background: var(--accent-primary);
  border-color: var(--accent-primary);
  color: var(--accent-contrast, #fff);
}

@media (max-width: 1000px) {
  .home-page__content {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .home-page {
    gap: var(--space-6);
  }

  .home-page__future {
    padding: var(--space-5);
  }

  .home-page__login :deep(.base-button) {
    width: 100%;
  }
}
</style>
