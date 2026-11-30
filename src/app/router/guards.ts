import type { Router } from 'vue-router'
import { useAuthStore } from '@/modules/auth'

function safeRedirect(value: unknown): string | null {
  if (typeof value !== 'string') return null
  // 仅允许站内绝对路径，避免 query.redirect 被利用为站外跳转或自跳转循环。
  if (!value.startsWith('/') || value.startsWith('//')) return null
  if (value === '/login' || value.startsWith('/login?')) return null
  return value
}

export function setupGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const title = to.meta.title
    document.title = title ? `${title} · Hello!Note` : 'Hello!Note'

    const auth = useAuthStore()
    // 首次导航（含开屏期间）等待认证恢复完成，避免已登录闪现登录页、
    // 或 Token 失效时先显示受保护页面再被踢出。
    if (!auth.ready) await auth.initialize()

    if (to.meta.requiresAuth && !auth.isAuthenticated) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }

    if (to.name === 'login' && auth.isAuthenticated) {
      const redirect = safeRedirect(to.query.redirect)
      if (redirect) return { path: redirect }
      return { name: 'home' }
    }

    // 未登录访问首页时直接进入认证卡片，形成「开屏 → 登录 → 工作台」的完整链路。
    if (to.name === 'home' && !auth.isAuthenticated) {
      return { name: 'login' }
    }

    return true
  })
}
