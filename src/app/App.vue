<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
const router = useRouter()
const appStore = useAppStore()
const auth = useAuthStore()
const splashVisible = ref(false)
// 首个路由导航（含守卫重定向）是否已完成。
// 导航完成前 route 仍是 START_LOCATION（meta 为空），此时渲染布局会先落到
// DefaultLayout，把侧边栏和空内容区闪出来，随后守卫才重定向到登录页。
const routeReady = ref(false)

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

  // 等待首个导航落地（含守卫重定向）后再放行布局渲染。
  // 导航未完成时 route 仍是 START_LOCATION，meta.layout 为空会回落到
  // DefaultLayout，导致未登录用户先看到侧边栏与空内容区再被重定向到登录页。
  // 导航异常时同样放行，避免出现永久空白页。
  void router
    .isReady()
    .catch(() => undefined)
    .then(() => {
      routeReady.value = true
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

  <!-- 首个导航完成前不渲染布局：此时 route 仍是 START_LOCATION，
       布局会先回落到 DefaultLayout，把侧边栏与空内容区闪出来。 -->
  <component :is="layoutComponent" v-else-if="routeReady">
    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </component>

  <AppToast />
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
