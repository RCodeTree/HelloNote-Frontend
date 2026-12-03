<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/vue'
import { useAuthStore } from '@/modules/auth'
import { useTheme } from '@/composables/useTheme'
import UserAvatar from '@/components/common/UserAvatar.vue'
import AppIcon, { type IconName } from '@/components/common/AppIcon.vue'
import { useAppStore, type SidebarMode } from '@/stores/app.store'

const props = withDefaults(defineProps<{ placement?: 'sidebar' | 'topbar' }>(), {
  placement: 'sidebar',
})

const auth = useAuthStore()
const app = useAppStore()
const router = useRouter()
const { themeStore, options, setMode } = useTheme()

const { user, isAuthenticated } = storeToRefs(auth)
const { sidebarCollapsed, isMobile, effectiveMode } = storeToRefs(app)

const isTopbar = computed(() => props.placement === 'topbar')
const compact = computed(() => isTopbar.value || (sidebarCollapsed.value && !isMobile.value))

// 激活项索引：驱动分段控件里的滑动指示器（0=浅色 1=深色 2=系统）
const activeThemeIndex = computed(() => {
  const i = options.findIndex((o) => o.value === themeStore.mode)
  return i < 0 ? 0 : i
})

// 布局三态（从侧栏底部移入本菜单），与主题共用同一套分段控件样式
const layoutOptions: { value: SidebarMode; label: string; icon: IconName }[] = [
  { value: 'full', label: '完整侧栏', icon: 'layout-full' },
  { value: 'rail', label: '仅显示图标', icon: 'layout-rail' },
  { value: 'hidden', label: '自动隐藏', icon: 'layout-hidden' },
]
const activeLayoutIndex = computed(() => {
  const i = layoutOptions.findIndex((o) => o.value === effectiveMode.value)
  return i < 0 ? 0 : i
})

function iconFor(mode: string): IconName {
  if (mode === 'light') return 'sun'
  if (mode === 'dark') return 'moon'
  return 'monitor'
}

function setLayoutMode(mode: SidebarMode): void {
  app.setSidebarMode(mode)
}

function openProfile(): void {
  void router.push('/profile')
  app.closeMobile()
}

async function handleLogout(): Promise<void> {
  await auth.logout()
  await router.push('/login')
}
</script>

<template>
  <div
    class="sidebar-user"
    :class="{ 'is-collapsed': compact, 'sidebar-user--topbar': isTopbar }"
  >
    <!-- 已登录：头像 + 昵称，Headless UI Menu 弹出菜单（焦点管理 / 键盘导航 / 点击外部关闭） -->
    <Menu v-if="isAuthenticated" v-slot="{ open }" as="div" class="sidebar-user__inner">
      <MenuButton class="sidebar-user__trigger">
        <UserAvatar
          :name="user?.displayName || user?.username || '?'"
          :url="user?.avatarUrl"
          :size="isTopbar ? 30 : 34"
        />
        <span v-if="!compact" class="sidebar-user__info">
          <span class="sidebar-user__name">{{ user?.displayName }}</span>
          <span class="sidebar-user__sub">@{{ user?.username }}</span>
        </span>
        <AppIcon
          v-if="!compact || isTopbar"
          name="chevron-down"
          :size="isTopbar ? 12 : 14"
          class="sidebar-user__chevron"
          :class="{ 'is-open': open }"
        />
      </MenuButton>

      <!-- 弹出菜单（贴底部向上展开）；MenuItems 关闭时自动卸载，无需 backdrop -->
      <Transition name="pop">
        <MenuItems class="sidebar-user__menu">
          <!-- 主题切换：普通按钮（非 MenuItem），点击切换主题但不关闭菜单 -->
          <div class="sidebar-user__section">
            <span class="sidebar-user__section-label">主题</span>
            <div class="sidebar-user__themes" :style="{ '--theme-index': activeThemeIndex }">
              <!-- 滑动高亮块：在三个等宽按钮之间平滑移动 -->
              <span class="sidebar-user__theme-indicator" aria-hidden="true" />
              <button
                v-for="opt in options"
                :key="opt.value"
                class="sidebar-user__theme"
                :class="{ 'is-active': themeStore.mode === opt.value }"
                :aria-label="opt.label"
                :aria-pressed="themeStore.mode === opt.value"
                @click="setMode(opt.value)"
              >
                <AppIcon :name="iconFor(opt.value)" :size="16" />
              </button>
            </div>
          </div>

          <!-- 布局切换：与主题同一行样式；移动端侧栏是抽屉、没有三态，故顶栏菜单不展示 -->
          <div v-if="!isTopbar" class="sidebar-user__section">
            <span class="sidebar-user__section-label">布局</span>
            <div class="sidebar-user__themes" :style="{ '--theme-index': activeLayoutIndex }">
              <span class="sidebar-user__theme-indicator" aria-hidden="true" />
              <button
                v-for="opt in layoutOptions"
                :key="opt.value"
                class="sidebar-user__theme"
                :class="{ 'is-active': effectiveMode === opt.value }"
                :aria-label="opt.label"
                :aria-pressed="effectiveMode === opt.value"
                @click="setLayoutMode(opt.value)"
              >
                <AppIcon :name="opt.icon" :size="16" />
              </button>
            </div>
          </div>

          <div class="sidebar-user__divider" />

          <!-- MenuItem 必须显式 as="button"：默认 template 无法向多子节点转发 props -->
          <MenuItem as="button" class="sidebar-user__item" @click="openProfile">
            <AppIcon name="user" :size="16" />
            <span>个人中心</span>
          </MenuItem>

          <MenuItem as="button" class="sidebar-user__item sidebar-user__item--danger" @click="handleLogout">
            <AppIcon name="logout" :size="16" />
            <span>退出登录</span>
          </MenuItem>
        </MenuItems>
      </Transition>
    </Menu>

    <!-- 未登录：登录入口 -->
    <RouterLink
      v-else
      to="/login"
      class="sidebar-user__trigger sidebar-user__trigger--link"
      @click="app.closeMobile"
    >
      <UserAvatar name="?" :size="isTopbar ? 30 : 34" />
      <span v-if="!compact" class="sidebar-user__info">
        <span class="sidebar-user__name">登录 / 注册</span>
      </span>
    </RouterLink>
  </div>
</template>

<style scoped>
.sidebar-user {
  position: relative;
  padding-top: var(--space-3);
  border-top: 1px solid var(--border-default);
}
.sidebar-user__inner {
  width: 100%;
}
.sidebar-user__trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
  text-align: left;
  text-decoration: none;
  transition: background var(--duration-fast) var(--ease-standard);
}
.sidebar-user__trigger:hover {
  background: var(--bg-secondary);
}
.is-collapsed .sidebar-user__trigger {
  justify-content: center;
  padding: 8px;
}
.sidebar-user--topbar {
  padding-top: 0;
  border-top: none;
}
.sidebar-user--topbar .sidebar-user__inner {
  width: auto;
}
.sidebar-user--topbar .sidebar-user__trigger,
.sidebar-user--topbar.is-collapsed .sidebar-user__trigger {
  width: auto;
  min-height: 36px;
  gap: 6px;
  padding: 3px 6px 3px 3px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-full);
  background: var(--bg-card);
}
.sidebar-user--topbar .sidebar-user__trigger:hover {
  background: var(--bg-secondary);
}
.sidebar-user--topbar .sidebar-user__menu {
  left: auto;
  right: 0;
  top: calc(100% + 8px);
  bottom: auto;
  width: 220px;
}
.sidebar-user__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}
.sidebar-user__name {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sidebar-user__sub {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sidebar-user__chevron {
  flex-shrink: 0;
  color: var(--text-muted);
  transition: transform var(--duration-fast) var(--ease-standard);
}
.sidebar-user__chevron.is-open {
  transform: rotate(180deg);
}
.sidebar-user__menu {
  position: absolute;
  left: 8px;
  bottom: calc(100% + 8px);
  z-index: 75;
  /* 固定最小宽度：侧栏收起（76px）时菜单也能完整显示文字而不换行 */
  width: 200px;
  max-width: calc(100vw - 24px);
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-card);
  box-shadow: var(--shadow-floating);
}
.sidebar-user__item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 9px 12px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  text-align: left;
  transition: all var(--duration-fast) var(--ease-standard);
}
.sidebar-user__item:hover {
  background: var(--bg-secondary);
  color: var(--text-primary);
}
.sidebar-user__item--danger:hover {
  color: var(--danger);
}
/* 菜单内的分段设置区块：主题 / 布局共用同一套行与控件样式 */
.sidebar-user__section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 4px 12px;
}
.sidebar-user__section-label {
  font-size: 13px;
  color: var(--text-muted);
  flex-shrink: 0;
}
.sidebar-user__themes {
  /* 尺寸变量：指示器位置由索引 ×(按钮宽 + 间距) 计算，改尺寸时自动同步 */
  --theme-btn-w: 30px;
  --theme-btn-h: 28px;
  --theme-gap: 4px;
  --theme-pad: 3px;
  position: relative;
  display: inline-flex;
  gap: var(--theme-gap);
  padding: var(--theme-pad);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
}
/* 滑动高亮块：在三个等宽按钮之间平滑移动 */
.sidebar-user__theme-indicator {
  position: absolute;
  top: var(--theme-pad);
  left: var(--theme-pad);
  z-index: 0;
  width: var(--theme-btn-w);
  height: var(--theme-btn-h);
  border-radius: var(--radius-sm);
  background: var(--bg-card);
  box-shadow: var(--shadow-card);
  transform: translateX(calc(var(--theme-index, 0) * (var(--theme-btn-w) + var(--theme-gap))));
  transition:
    transform 340ms var(--ease-emphasized),
    background-color 300ms var(--ease-standard),
    box-shadow 300ms var(--ease-standard);
  pointer-events: none;
}
.sidebar-user__theme {
  position: relative;
  z-index: 1; /* 图标在指示器之上 */
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--theme-btn-w);
  height: var(--theme-btn-h);
  border: none;
  border-radius: var(--radius-sm);
  background: transparent; /* 高亮交给滑动指示器，避免双重背景 */
  color: var(--text-muted);
  cursor: pointer;
  transition:
    color var(--duration-base) var(--ease-standard),
    transform var(--duration-fast) var(--ease-emphasized);
}
.sidebar-user__theme:hover {
  color: var(--text-primary);
}
.sidebar-user__theme:active {
  transform: scale(0.9);
}
.sidebar-user__theme.is-active {
  color: var(--accent-primary);
}
.sidebar-user__theme.is-active :deep(svg) {
  transform: scale(1.08);
}
.sidebar-user__theme :deep(svg) {
  transition: transform 340ms var(--ease-emphasized);
}
.sidebar-user__divider {
  height: 1px;
  margin: 4px 6px;
  background: var(--border-default);
}
.sidebar-user__trigger--link {
  color: var(--text-secondary);
}

/* 菜单弹出动画：自下而上 */
.pop-enter-active,
.pop-leave-active {
  transition: opacity var(--duration-fast) var(--ease-standard), transform var(--duration-fast) var(--ease-standard);
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

/* 尊重系统「减少动态效果」偏好 */
@media (prefers-reduced-motion: reduce) {
  .sidebar-user__theme-indicator,
  .sidebar-user__theme,
  .sidebar-user__theme :deep(svg) {
    transition-duration: 0.01ms !important;
  }
}
</style>
