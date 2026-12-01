import type { Directive, DirectiveBinding } from 'vue'

/** 提示气泡的展开方向 */
export type TipPlacement = 'top' | 'bottom' | 'left' | 'right'

export interface TipConfig {
  /** 提示文案；传空字符串表示「当前不显示提示」 */
  text?: string
  /** 展开方向，默认 top；空间不足时自动翻转 */
  placement?: TipPlacement
  /** 悬停延迟（毫秒），默认 380 */
  delay?: number
}

type TipValue = string | TipConfig | null | undefined

interface TipState {
  text: string
  placement: TipPlacement
  delay: number
  timer: number | null
}

/** 悬停多久后出现提示（毫秒） */
const DEFAULT_DELAY = 380
/** 气泡与触发元素之间的间距 */
const GAP = 10
/** 气泡与视口边缘的最小间距 */
const EDGE = 8
/**
 * 提示气泡只服务于 PC / 大屏。
 * 断点与 app.store 的移动端判定保持一致（<768 为移动端），
 * 触屏与移动端本身没有指针悬停场景，也不需要文字气泡。
 */
const MIN_VIEWPORT = 768

const states = new WeakMap<HTMLElement, TipState>()

let bubble: HTMLElement | null = null
let owner: HTMLElement | null = null
let rafId = 0

/**
 * 解析指令参数：
 * - 字符串 → 文案
 * - 对象 → 文案 / 方向 / 延迟
 * - 未传（undefined / null）→ 返回 text: null，表示「沿用原有文案」
 */
function resolveConfig(
  value: TipValue,
): { text: string | null; placement: TipPlacement; delay: number } {
  const placement: TipPlacement = 'top'
  let delay = DEFAULT_DELAY
  if (typeof value === 'string') return { text: value, placement, delay }
  if (value && typeof value === 'object') {
    return {
      text: typeof value.text === 'string' ? value.text : null,
      placement: value.placement ?? placement,
      delay: typeof value.delay === 'number' ? value.delay : delay,
    }
  }
  return { text: null, placement, delay }
}

function ensureBubble(): HTMLElement {
  if (bubble) return bubble
  const el = document.createElement('div')
  el.className = 'app-tip'
  el.setAttribute('role', 'tooltip')
  el.setAttribute('aria-hidden', 'true')
  document.body.appendChild(el)
  bubble = el
  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
  return el
}

/** 大屏（PC / 平板横屏等）才提供悬停提示 */
function canShowTip(): boolean {
  return typeof window !== 'undefined' && window.innerWidth >= MIN_VIEWPORT
}

function show(el: HTMLElement): void {
  const state = states.get(el)
  if (!state || !state.text) return
  if (!canShowTip()) return
  const tip = ensureBubble()
  tip.textContent = state.text
  tip.classList.add('is-visible')
  owner = el
  place()
}

function hide(): void {
  if (!bubble) return
  bubble.classList.remove('is-visible')
  owner = null
}

/** 计算气泡位置：优先按设定方向，空间不足时翻转，最后收进视口内 */
function place(): void {
  if (!bubble || !owner) return
  const state = states.get(owner)
  const rect = owner.getBoundingClientRect()
  const width = bubble.offsetWidth
  const height = bubble.offsetHeight
  const vw = document.documentElement.clientWidth
  const vh = document.documentElement.clientHeight

  let placement: TipPlacement = state?.placement ?? 'top'
  if (placement === 'top' && rect.top - GAP - height < EDGE) placement = 'bottom'
  else if (placement === 'bottom' && rect.bottom + GAP + height > vh - EDGE) placement = 'top'
  else if (placement === 'left' && rect.left - GAP - width < EDGE) placement = 'right'
  else if (placement === 'right' && rect.right + GAP + width > vw - EDGE) placement = 'left'

  let left: number
  let top: number
  if (placement === 'left') {
    left = rect.left - GAP - width
    top = rect.top + rect.height / 2 - height / 2
  } else if (placement === 'right') {
    left = rect.right + GAP
    top = rect.top + rect.height / 2 - height / 2
  } else {
    left = rect.left + rect.width / 2 - width / 2
    top = placement === 'top' ? rect.top - GAP - height : rect.bottom + GAP
  }

  left = Math.min(Math.max(left, EDGE), Math.max(EDGE, vw - width - EDGE))
  top = Math.min(Math.max(top, EDGE), Math.max(EDGE, vh - height - EDGE))

  bubble.dataset.placement = placement
  bubble.style.left = `${Math.round(left)}px`
  bubble.style.top = `${Math.round(top)}px`
  // 角标对齐触发元素中心，并限制在气泡内
  const caretX = Math.min(Math.max(rect.left + rect.width / 2 - left, 10), Math.max(width - 10, 10))
  const caretY = Math.min(Math.max(rect.top + rect.height / 2 - top, 10), Math.max(height - 10, 10))
  bubble.style.setProperty('--tip-caret-x', `${Math.round(caretX)}px`)
  bubble.style.setProperty('--tip-caret-y', `${Math.round(caretY)}px`)
}

function onViewportChange(): void {
  if (rafId) return
  rafId = window.requestAnimationFrame(() => {
    rafId = 0
    if (!owner) return
    // 视口缩到移动端尺寸时收起提示，回到大屏再由下一次悬停触发
    if (!canShowTip()) {
      hide()
      return
    }
    place()
  })
}

function onPointerEnter(e: PointerEvent): void {
  // 触摸设备不弹提示，避免点击时闪现
  if (e.pointerType === 'touch') return
  const el = e.currentTarget as HTMLElement
  const state = states.get(el)
  if (!state || !state.text) return
  if (state.timer !== null) window.clearTimeout(state.timer)
  state.timer = window.setTimeout(() => {
    state.timer = null
    show(el)
  }, state.delay)
}

function onPointerLeave(e: PointerEvent): void {
  const el = e.currentTarget as HTMLElement
  const state = states.get(el)
  if (state && state.timer !== null) {
    window.clearTimeout(state.timer)
    state.timer = null
  }
  if (owner === el) hide()
}

function onFocusIn(e: FocusEvent): void {
  const el = e.currentTarget as HTMLElement
  const state = states.get(el)
  if (!state || !state.text) return
  // 仅键盘聚焦时提示：鼠标点击聚焦不应弹出
  if (!el.matches(':focus-visible')) return
  show(el)
}

function onFocusOut(e: FocusEvent): void {
  if (owner === (e.currentTarget as HTMLElement)) hide()
}

function onPointerDown(): void {
  hide()
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') hide()
}

function mount(el: HTMLElement, binding: DirectiveBinding<TipValue>): void {
  const cfg = resolveConfig(binding.value)
  // 移除原生 title，避免浏览器灰色小框与自定义气泡同时出现
  const title = el.getAttribute('title')?.trim() ?? ''
  el.removeAttribute('title')
  const text = cfg.text ?? title

  states.set(el, {
    text,
    placement: cfg.placement,
    delay: cfg.delay,
    timer: null,
  })
  // 监听必须无条件挂载：文案可能在挂载后才出现
  // （例如侧栏折叠后才显示导航项名称），空文案时 show() 内部会直接跳过。
  el.addEventListener('pointerenter', onPointerEnter)
  el.addEventListener('pointerleave', onPointerLeave)
  el.addEventListener('focusin', onFocusIn)
  el.addEventListener('focusout', onFocusOut)
  el.addEventListener('pointerdown', onPointerDown)
  el.addEventListener('keydown', onKeydown)

  applyAccessibleName(el, text)
}

/** 原生 title 常常是图标按钮唯一的无障碍名，改用 aria-label 保留语义 */
function applyAccessibleName(el: HTMLElement, text: string): void {
  if (!text) return
  if (el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')) return
  // 用 innerText 而非 textContent：折叠态侧栏等场景下文字虽在 DOM 中却被
  // display:none 隐藏，此时对屏幕阅读器而言同样没有可读名称。
  if (el.innerText.trim()) return
  el.setAttribute('aria-label', text)
}

function update(el: HTMLElement, binding: DirectiveBinding<TipValue>): void {
  const state = states.get(el)
  if (!state) return
  const cfg = resolveConfig(binding.value)
  // 指令未给出文案时沿用原值（title 兜底只在挂载时生效一次）
  if (cfg.text !== null) state.text = cfg.text
  state.placement = cfg.placement
  state.delay = cfg.delay
  applyAccessibleName(el, state.text)
  if (owner !== el) return
  if (!state.text || !bubble) {
    hide()
    return
  }
  bubble.textContent = state.text
  place()
}

function unmount(el: HTMLElement): void {
  const state = states.get(el)
  if (state && state.timer !== null) window.clearTimeout(state.timer)
  states.delete(el)
  if (owner === el) hide()
  el.removeEventListener('pointerenter', onPointerEnter)
  el.removeEventListener('pointerleave', onPointerLeave)
  el.removeEventListener('focusin', onFocusIn)
  el.removeEventListener('focusout', onFocusOut)
  el.removeEventListener('pointerdown', onPointerDown)
  el.removeEventListener('keydown', onKeydown)
}

/**
 * v-tip：平台统一的悬停提示（当前只用于侧边栏折叠态的图标项）。
 * 用法：v-tip="'文案'" / v-tip="{ text: '文案', placement: 'bottom' }"
 * - 只在 PC / 大屏（视口 ≥ 768px）出现，触屏与移动端不弹；
 * - 挂载时会移除元素的原生 title，改用平台气泡提示；
 * - 原生 title 曾承担的无障碍名会转写为 aria-label。
 */
export const tooltipDirective: Directive<HTMLElement, TipValue> = {
  mounted: mount,
  updated: update,
  unmounted: unmount,
}

export default tooltipDirective
