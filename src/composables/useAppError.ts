// 请求层 → 页面层的轻量错误通道。
// 不让 services 直接依赖 router，避免 services → router → pages → services 的循环依赖。
export type AppErrorKind = 'forbidden' | 'server'

export interface AppErrorPayload {
  kind: AppErrorKind
  status?: number
  from?: string
}

type AppErrorHandler = (payload: AppErrorPayload) => void

let handler: AppErrorHandler | null = null
let pending: AppErrorPayload | null = null

/** 由 App 根组件注册处理器；首屏导航未就绪时错误先入队，注册后立即补发。 */
export function registerAppErrorHandler(next: AppErrorHandler | null): void {
  handler = next
  if (!handler || !pending) return
  const queued = pending
  pending = null
  handler(queued)
}

/** 请求拦截器等非组件位置调用：上报需要页面级回显的错误。 */
export function reportAppError(payload: AppErrorPayload): void {
  if (handler) {
    handler(payload)
    return
  }
  // 只暂存最后一个错误，避免开屏期间多次失败造成连续跳转。
  pending = payload
}
