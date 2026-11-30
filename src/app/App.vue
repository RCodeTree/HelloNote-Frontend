<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import BlankLayout from '@/layouts/BlankLayout.vue'
import AppToast from '@/components/feedback/AppToast.vue'
import SplashScreen from '@/components/common/SplashScreen.vue'
import { useAppStore } from '@/stores/app.store'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useActivityTracker } from '@/modules/dashboard/composables/useActivityTracker'
import { useNotifications } from '@/composables/useNotifications'

const SPLASH_KEY = 'hellonote_splash_seen'

const route = useRoute()
const appStore = useAppStore()
const auth = useAuthStore()
const splashVisible = ref(false)

function hasSeenSplash(): boolean {
  try {
    return localStorage.getItem(SPLASH_KEY) === '1'
  } catch {
    return true
  }
}

function markSplashSeen(): void {
  try {
    localStorage.setItem(SPLASH_KEY, '1')
  } catch {
    // 隐私模式下 localStorage 不可用时，本次会话仍正常播放动画。
  }
}

onMounted(() => {
  const shouldPlay = !hasSeenSplash()
  // 开屏结束前完成认证恢复；与路由守卫共用 auth.initialize() 的同一个 Promise。
  void auth.initialize().then(() => {
    if (!shouldPlay) return
    markSplashSeen()
    splashVisible.value = true
  })
})

// 全局活跃时长心跳：覆盖所有登录态页面（含编辑器），为面板「活动时长」累计数据
useActivityTracker()

// 全局通知轮询：新通知与好友消息以左下角 toast 推送
useNotifications()

const layouts = { default: DefaultLayout, blank: BlankLayout }
const layoutComponent = computed(
  () => layouts[(route.meta.layout as 'default' | 'blank') ?? 'default'] ?? DefaultLayout,
)

// 初始化侧边栏的响应式（多端自适应）行为
appStore.initResponsive()
</script>

<template>
  <SplashScreen v-if="splashVisible" @finished="splashVisible = false" />

  <template v-else>
    <component :is="layoutComponent">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </component>
    <AppToast />
  </template>
</template>

<style>
.page-enter-active,
.page-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-standard),
    transform var(--duration-base) var(--ease-standard);
}
.page-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.page-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
@media (prefers-reduced-motion: reduce) {
  .page-enter-active,
  .page-leave-active {
    transition: none;
  }
}
</style>
