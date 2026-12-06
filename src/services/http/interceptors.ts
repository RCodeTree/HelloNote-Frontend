import type { AxiosError, AxiosInstance, AxiosResponse } from 'axios'
import { reportAppError } from '@/composables/useAppError'

// 统一拦截器：请求头注入鉴权 Token，响应层统一处理。
// 注意：业务模块不应各自创建 Axios 实例，统一走 services/http/client.ts。

function currentLocation(): string {
  const { pathname, search } = window.location
  return `${pathname}${search}` || '/'
}

// 已经在状态页时不再互相跳转，避免后台轮询失败造成反复 replace。
function isErrorPage(path: string): boolean {
  return (
    path === '/403' ||
    path.startsWith('/403?') ||
    path === '/500' ||
    path.startsWith('/500?')
  )
}

export function setupInterceptors(instance: AxiosInstance): void {
  instance.interceptors.request.use((config) => {
    const token = localStorage.getItem('hellonote_token')
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`)
    }
    return config
  })

  instance.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error: AxiosError) => {
      const status = error.response?.status
      const from = currentLocation()

      // 令牌失效：清除本地凭证并回到登录页，保留原目标与过期原因。
      // 已在登录页时不跳转，避免登录接口本身的 401 造成循环。
      if (status === 401) {
        localStorage.removeItem('hellonote_token')
        if (window.location.pathname !== '/login') {
          const params = new URLSearchParams()
          params.set('reason', 'expired')
          if (from !== '/') params.set('redirect', from)
          window.location.href = `/login?${params.toString()}`
        }
        return Promise.reject(error)
      }

      // 无权限与服务端异常交给 App 根组件做页面级回显。
      // 取消请求不视为故障（例如组件卸载时中断轮询）。
      if (status === 403) {
        if (!isErrorPage(from)) reportAppError({ kind: 'forbidden', from })
        return Promise.reject(error)
      }

      const aborted = error.code === 'ERR_CANCELED'
      const serverFailure =
        (status !== undefined && status >= 500) || (status === undefined && !aborted)
      if (serverFailure && !isErrorPage(from)) {
        reportAppError({ kind: 'server', status, from })
      }

      return Promise.reject(error)
    },
  )
}
