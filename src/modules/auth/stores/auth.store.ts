import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as authApi from '../api/auth.api'
import type { AuthUser, LoginPayload, RegisterPayload, UpdateProfilePayload } from '../types/auth.types'

const TOKEN_KEY = 'hellonote_token'

// 后端字段名 → 中文提示
const FIELD_LABELS: Record<string, string> = {
  username: '用户名',
  display_name: '昵称',
  email: '邮箱',
  password: '密码',
  account: '账号',
  file: '头像',
  bio: '个人简介',
}

// 从 Axios 错误中提取可读信息：
// detail 为字符串（业务错误）直接用；为数组（422 校验错误）则转成中文句子。
function toErrorMessage(e: unknown, fallback: string): string {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
  if (typeof detail === 'string' && detail) return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const parts = detail.map((item) => {
      const { loc, msg } = item as { loc?: unknown[]; msg?: string }
      const field = Array.isArray(loc) && loc.length > 0 ? String(loc[loc.length - 1]) : ''
      const label = FIELD_LABELS[field] ?? field
      if (msg?.includes('Field required')) return `${label}为必填项`
      if (msg?.includes('at least')) return `${label}长度不足`
      if (msg?.includes('at most')) return `${label}长度超限`
      return label ? `${label}格式不正确` : fallback
    })
    return parts.join('；')
  }
  return fallback
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<AuthUser | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const ready = ref(false)

  // 认证初始化只执行一次：App 开屏、路由守卫共用同一 Promise，避免重复请求 /auth/me。
  let initPromise: Promise<void> | null = null

  const isAuthenticated = computed(() => !!token.value)

  function persist(t: string): void {
    token.value = t
    localStorage.setItem(TOKEN_KEY, t)
  }

  async function login(payload: LoginPayload): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const res = await authApi.login(payload)
      persist(res.token)
      user.value = res.user
      ready.value = true
      return true
    } catch (e) {
      error.value = toErrorMessage(e, '登录失败，请稍后重试')
      return false
    } finally {
      loading.value = false
    }
  }

  async function register(payload: RegisterPayload): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const created = await authApi.register(payload)
      // 注册成功后自动登录
      return await login({ account: created.username, password: payload.password })
    } catch (e) {
      error.value = toErrorMessage(e, '注册失败，请稍后重试')
      return false
    } finally {
      loading.value = false
    }
  }

  async function fetchUser(): Promise<void> {
    if (!token.value) return
    try {
      user.value = await authApi.fetchMe()
    } catch {
      await logout()
    }
  }

  /** 恢复登录态：有令牌时校验并拉取用户，无令牌时直接进入未登录态。 */
  function initialize(): Promise<void> {
    if (!initPromise) {
      initPromise = (async () => {
        if (token.value) await fetchUser()
        ready.value = true
      })()
    }
    return initPromise
  }

  async function updateProfile(payload: UpdateProfilePayload): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      user.value = await authApi.updateMe(payload)
      return true
    } catch (e) {
      error.value = toErrorMessage(e, '保存失败，请稍后重试')
      return false
    } finally {
      loading.value = false
    }
  }

  // 上传头像：成功后写回当前用户 avatarUrl，失败返回 null
  async function uploadAvatar(file: File): Promise<string | null> {
    loading.value = true
    error.value = null
    try {
      const url = await authApi.uploadAvatar(file)
      if (user.value) user.value.avatarUrl = url
      return url
    } catch (e) {
      error.value = toErrorMessage(e, '头像上传失败，请稍后重试')
      return null
    } finally {
      loading.value = false
    }
  }

  async function logout(): Promise<void> {
    try {
      await authApi.logout()
    } catch {
      // 网络异常或 token 已失效时，仍需清除本地凭证
    } finally {
      token.value = null
      user.value = null
      ready.value = true
      localStorage.removeItem(TOKEN_KEY)
    }
  }

  return {
    token,
    user,
    loading,
    error,
    ready,
    isAuthenticated,
    login,
    register,
    fetchUser,
    initialize,
    updateProfile,
    uploadAvatar,
    logout,
  }
})
