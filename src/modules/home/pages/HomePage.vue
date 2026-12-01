<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import HomeWelcome from '../components/HomeWelcome.vue'
import HomeSearch from '../components/HomeSearch.vue'
import HomeStatistics from '../components/HomeStatistics.vue'
import HomeComingSoon from '../components/HomeComingSoon.vue'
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

      <HomeComingSoon />
    </template>

    <section v-else class="home-page__login glass-panel">
      <div>
        <h2 class="home-page__login-title">登录后查看你的知识工作台</h2>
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
  width: 100%;
  /* 作为容器：让内部栅格按“内容区实际可用宽度”决策，
     而不是视口宽度——侧栏 full / rail / hidden 三态下可用宽度差异很大，
     仅靠视口媒体查询会把主栏挤到不足以容纳两列卡片。 */
  container-type: inline-size;
  container-name: home;
}

.home-page__content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 320px);
  gap: var(--space-6);
  align-items: start;
  min-width: 0;
}

/* 内容区不足以并排“主栏 + 置顶栏”时，置顶栏落到主栏下方 */
@media (max-width: 1000px) {
  .home-page__content {
    grid-template-columns: minmax(0, 1fr);
  }
}

@container home (max-width: 880px) {
  .home-page__content {
    grid-template-columns: minmax(0, 1fr);
  }
}

.home-page__recent,
.home-page__aside {
  min-width: 0;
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

  .home-page__login :deep(.base-button) {
    width: 100%;
  }
}
</style>
