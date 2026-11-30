// 笔友在线状态判定：最后活跃时间在阈值内视为在线。
// 后端认证请求以 60s 节流写入 last_active_at，前端轮询 8~10s 拉取，
// 阈值既容忍写库节流，又能区分「在线 / 离开 / 离线」三态。

/** 在线判定阈值（毫秒） */
const ONLINE_THRESHOLD_MS = 2 * 60 * 1000
/** 离开判定阈值（毫秒）：超过在线阈值但未超过此时长视为离开 */
const AWAY_THRESHOLD_MS = 10 * 60 * 1000

export type Presence = 'online' | 'away' | 'offline'

/** 状态文案 */
export const presenceLabel: Record<Presence, string> = {
  online: '在线',
  away: '离开',
  offline: '离线',
}

/**
 * 解析后端返回的活跃时间。
 * 后端存储的是 naive UTC datetime，JSON 序列化后不带时区标记（如 2026-11-30T03:42:21）。
 * 浏览器 new Date() 会按本地时区解析，在 UTC+8 环境产生 8 小时偏差，
 * 导致明明刚活跃的用户被判为离线。因此无时区标记时补 'Z' 强制按 UTC 解析。
 */
function parseActiveTime(value: string): number {
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
  return new Date(hasTimezone ? value : `${value}Z`).getTime()
}

/**
 * 三态在线状态。
 * @param lastActiveAt 后端返回的最近活跃时间
 * @param now 当前时间戳，传入响应式值可让状态随时间自动刷新
 */
export function getPresence(lastActiveAt: string | null | undefined, now: number = Date.now()): Presence {
  if (!lastActiveAt) return 'offline'
  const t = parseActiveTime(lastActiveAt)
  if (Number.isNaN(t)) return 'offline'
  const elapsed = now - t
  if (elapsed <= ONLINE_THRESHOLD_MS) return 'online'
  if (elapsed <= AWAY_THRESHOLD_MS) return 'away'
  return 'offline'
}

/** 是否在线（兼容旧调用） */
export function isUserOnline(lastActiveAt: string | null | undefined, now?: number): boolean {
  return getPresence(lastActiveAt, now) === 'online'
}
