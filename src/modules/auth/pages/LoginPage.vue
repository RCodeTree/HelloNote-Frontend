<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth'
import BaseInput from '@/components/common/BaseInput.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import AppLogo from '@/components/common/AppLogo.vue'

type AuthMode = 'login' | 'register'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const sessionExpired = computed(() => route.query.reason === 'expired')

const mode = ref<AuthMode>('login')
const showLoginPassword = ref(false)
const showRegisterPassword = ref(false)
const submitting = ref(false)
const busy = computed(() => submitting.value || auth.loading)

const bookOpen = ref(false)
const sheetVisible = ref(false)
const formHost = ref<HTMLElement | null>(null)
const bodyHost = ref<HTMLElement | null>(null)
// 翻页方向：登录 → 注册视为「向后翻」，注册 → 登录视为「向前回翻」
const flipDirection = ref<'forward' | 'backward'>('forward')

let revealTimer: ReturnType<typeof setTimeout> | null = null
let closeTimer: ReturnType<typeof setTimeout> | null = null

const loginForm = reactive({ account: '', password: '' })
const registerForm = reactive({ username: '', displayName: '', email: '', password: '' })

const errors = reactive({
  account: '',
  password: '',
  username: '',
  displayName: '',
  email: '',
  registerPassword: '',
})

const EMAIL_RE = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function clearMotionTimers(): void {
  if (revealTimer !== null) {
    clearTimeout(revealTimer)
    revealTimer = null
  }
  if (closeTimer !== null) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

function focusFirstInput(): void {
  formHost.value?.querySelector<HTMLInputElement>('input:not([disabled])')?.focus()
}

function resetErrors(): void {
  Object.keys(errors).forEach((key) => {
    errors[key as keyof typeof errors] = ''
  })
  auth.error = null
}

function openBook(): void {
  if (bookOpen.value || busy.value) return
  clearMotionTimers()
  resetErrors()
  bookOpen.value = true
  // 揭幕时机：等书本翻开约六成（--book-open-duration 的六成）再浮出表单，
  // 避免表单先于书本出现、两段动效互相抢节奏。
  revealTimer = setTimeout(
    () => {
      sheetVisible.value = true
      revealTimer = null
      void nextTick(focusFirstInput)
    },
    reducedMotion() ? 0 : 620,
  )
}

function closeBook(): void {
  if (!bookOpen.value || busy.value) return
  clearMotionTimers()
  sheetVisible.value = false
  // 表格离场播完再合上书本，收拢过程才是「合上」而不是「塌陷」。
  closeTimer = setTimeout(
    () => {
      bookOpen.value = false
      closeTimer = null
    },
    reducedMotion() ? 0 : 300,
  )
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeBook()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  clearMotionTimers()
  window.removeEventListener('keydown', onKeydown)
})

function switchMode(next: AuthMode): void {
  if (busy.value || !sheetVisible.value || mode.value === next) return
  // 方向只与「目标」有关：去注册页是向后翻，回登录页是向前回翻
  flipDirection.value = next === 'register' ? 'forward' : 'backward'
  mode.value = next
  resetErrors()
}

// 登录 / 注册两表单高度不同（注册多两行），切换时若不处理高度，
// 容器会在翻页中点「塌一下再跳一下」。这里在翻页过渡的起止点分别
// 锁定旧高度、过渡到新高度，让高度变化与 3D 翻页同一节奏完成。
function lockBodyHeight(): void {
  const body = bodyHost.value
  if (!body || reducedMotion()) return
  body.style.height = `${body.offsetHeight}px`
}

function unlockBodyHeight(target: Element): void {
  const body = bodyHost.value
  if (!body || reducedMotion()) return
  const targetHeight = (target as HTMLElement).offsetHeight
  // 下一帧再写入新高度，确保「旧高 → 新高」之间有一次重排，
  // 高度过渡才会被 CSS transition 捕捉到，而不是直接跳变。
  requestAnimationFrame(() => {
    body.style.height = `${targetHeight}px`
  })
}

function clearBodyHeight(): void {
  const body = bodyHost.value
  if (!body) return
  // 过渡结束后清掉内联高度，让容器回归随内容自适应；
  // 清空时也触发 transition，因此先关掉过渡再复位，避免二次动画。
  body.style.transition = 'none'
  body.style.height = ''
  void body.offsetHeight
  body.style.transition = ''
}

function validateLogin(): boolean {
  let valid = true
  errors.account = loginForm.account.trim() ? '' : '请输入用户名或邮箱'
  errors.password = loginForm.password ? '' : '请输入密码'
  if (errors.account || errors.password) valid = false
  return valid
}

function validateRegister(): boolean {
  let valid = true
  errors.username = registerForm.username.trim().length >= 3 ? '' : '用户名至少 3 个字符'
  errors.displayName = registerForm.displayName.trim() ? '' : '请填写昵称'
  errors.email = EMAIL_RE.test(registerForm.email.trim()) ? '' : '请输入有效的邮箱地址'
  errors.registerPassword = registerForm.password.length >= 6 ? '' : '密码至少 6 位'
  if (errors.username || errors.displayName || errors.email || errors.registerPassword) valid = false
  return valid
}

function resolveRedirect(): string {
  const raw = route.query.redirect
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/'
}

async function onSubmit(): Promise<void> {
  if (busy.value) return
  resetErrors()

  if (mode.value === 'login' && !validateLogin()) return
  if (mode.value === 'register' && !validateRegister()) return

  submitting.value = true
  try {
    const ok =
      mode.value === 'login'
        ? await auth.login({ account: loginForm.account, password: loginForm.password })
        : await auth.register({
            username: registerForm.username,
            displayName: registerForm.displayName,
            email: registerForm.email,
            password: registerForm.password,
          })

    if (ok) await router.replace(resolveRedirect())
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-page__grain" aria-hidden="true" />

    <main class="book-stage" :class="{ 'is-open': bookOpen }">
      <div class="book">
        <button
          v-if="!bookOpen"
          type="button"
          class="book__open-hit"
          aria-label="打开 Hello!Note 登录书本"
          aria-controls="auth-sheet"
          :aria-expanded="false"
          @click="openBook"
        />
        <button
          v-if="bookOpen"
          type="button"
          class="book__close-hit"
          aria-label="点击书本合上"
          :disabled="busy"
          @click="closeBook"
        />

        <div class="book__shadow" aria-hidden="true" />

        <div class="book__stack" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <div class="book__cover" aria-hidden="true">
          <div class="book__cover-inner">
            <AppLogo :show-text="true" />
            <span class="book__divider" />
            <strong class="book__title">打开你的笔记</strong>
            <span class="book__hint">轻点封面 · 开始记录</span>
          </div>
        </div>

        <div class="book__turn" aria-hidden="true" />

        <Transition name="sheet">
          <section
            v-if="sheetVisible"
            id="auth-sheet"
            ref="formHost"
            class="auth-sheet glass-floating"
            aria-labelledby="auth-title"
          >
            <!-- 小屏关闭入口的视觉提示：与评论面板一致的拖拽条，无多余文字 -->
            <span v-if="bookOpen" class="auth-sheet__handle" aria-hidden="true" />
            <header class="auth-sheet__head">
              <div class="auth-sheet__heading">
                <h1 id="auth-title" class="auth-sheet__title">
                  {{ mode === 'login' ? '欢迎回来' : '开始记录' }}
                </h1>
              </div>
            </header>

            <div class="login-tabs" role="tablist" aria-label="登录或注册">
              <button
                type="button"
                class="login-tabs__item"
                :class="{ 'is-active': mode === 'login' }"
                :aria-selected="mode === 'login'"
                :disabled="busy"
                @click="switchMode('login')"
              >
                登录
              </button>
              <button
                type="button"
                class="login-tabs__item"
                :class="{ 'is-active': mode === 'register' }"
                :aria-selected="mode === 'register'"
                :disabled="busy"
                @click="switchMode('register')"
              >
                注册
              </button>
            </div>

            <div ref="bodyHost" class="auth-sheet__body">
              <Transition
                :name="flipDirection === 'forward' ? 'form-flip-forward' : 'form-flip-backward'"
                mode="out-in"
                @before-leave="lockBodyHeight"
                @enter="unlockBodyHeight"
                @after-enter="clearBodyHeight"
              >
                <form :key="mode" class="login-form" novalidate @submit.prevent="onSubmit">
                  <template v-if="mode === 'login'">
                    <BaseInput
                      v-model="loginForm.account"
                      label="用户名 / 邮箱"
                      placeholder="请输入用户名或邮箱"
                      autocomplete="username"
                      :error="errors.account"
                      :disabled="busy"
                    />
                    <BaseInput
                      v-model="loginForm.password"
                      label="密码"
                      :type="showLoginPassword ? 'text' : 'password'"
                      placeholder="请输入密码"
                      autocomplete="current-password"
                      :error="errors.password"
                      :disabled="busy"
                    >
                      <template #trailing>
                        <button
                          type="button"
                          class="password-toggle"
                          :aria-label="showLoginPassword ? '隐藏密码' : '显示密码'"
                          @click="showLoginPassword = !showLoginPassword"
                        >
                          <AppIcon name="eye" :size="15" />
                          <span>{{ showLoginPassword ? '隐藏' : '显示' }}</span>
                        </button>
                      </template>
                    </BaseInput>
                  </template>

                  <template v-else>
                    <BaseInput
                      v-model="registerForm.username"
                      label="用户名"
                      placeholder="至少 3 个字符"
                      autocomplete="username"
                      :error="errors.username"
                      :disabled="busy"
                    />
                    <BaseInput
                      v-model="registerForm.displayName"
                      label="昵称"
                      placeholder="希望别人如何称呼你"
                      :error="errors.displayName"
                      :disabled="busy"
                    />
                    <BaseInput
                      v-model="registerForm.email"
                      label="邮箱"
                      type="email"
                      placeholder="you@example.com"
                      autocomplete="email"
                      :error="errors.email"
                      :disabled="busy"
                    />
                    <BaseInput
                      v-model="registerForm.password"
                      label="密码"
                      :type="showRegisterPassword ? 'text' : 'password'"
                      placeholder="至少 6 位"
                      autocomplete="new-password"
                      :error="errors.registerPassword"
                      :disabled="busy"
                    >
                      <template #trailing>
                        <button
                          type="button"
                          class="password-toggle"
                          :aria-label="showRegisterPassword ? '隐藏密码' : '显示密码'"
                          @click="showRegisterPassword = !showRegisterPassword"
                        >
                          <AppIcon name="eye" :size="15" />
                          <span>{{ showRegisterPassword ? '隐藏' : '显示' }}</span>
                        </button>
                      </template>
                    </BaseInput>
                  </template>

                  <p
                    v-if="sessionExpired && !auth.error"
                    class="login-form__notice"
                    role="status"
                    aria-live="polite"
                  >
                    登录状态已过期，请重新登录。
                  </p>
                  <p v-if="auth.error" class="login-form__error" role="alert" aria-live="polite">
                    {{ auth.error }}
                  </p>

                  <BaseButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    class="login-form__submit"
                    :loading="busy"
                    :disabled="busy"
                  >
                    {{ mode === 'login' ? '登录' : '创建账号' }}
                  </BaseButton>
                </form>
              </Transition>
            </div>
          </section>
        </Transition>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  /* 盒模型统一为 border-box：min-height 与 padding 并存时不会溢出，
     否则页面永远多出一条竖向滚动条；卡片宽度也不再被内边距额外撑宽。 */
  box-sizing: border-box;

  /* 尺寸基准：随视口连续变化，书本与表单在任意设备上比例协调。
     --book-w 同时驱动封面排版字号；--sheet-w 按剩余空间收缩，
     保证「书本 + 表单」整组永远落在可视区内。 */
  --gutter: clamp(16px, 4vw, 48px);
  --book-w: clamp(248px, min(72vw, 78dvh), 400px);
  --book-h: clamp(340px, 60dvh, 600px);
  --stage-gap: clamp(18px, 3vw, 52px);
  --sheet-w: min(
    clamp(292px, 28vw, 400px),
    calc(100vw - var(--book-w) - var(--stage-gap) - 2 * var(--gutter) - 4px)
  );

  /* 书本开启时序：集中声明，翻页 / 封面 / 书页 / 阴影共用同一节奏，
     避免各处写死时长后彼此错位。整体比原值放慢约三成，
     曲线取「起步柔和、末段稳稳落定」，读起来像被缓缓掀开而不是弹出。 */
  --book-open-duration: 1000ms;
  --book-open-ease: cubic-bezier(0.45, 0.05, 0.25, 1);
  /* 收拢比展开快：关闭属于「退出」，拖沓会让人以为没响应 */
  --book-close-duration: 560ms;
  --book-close-fade-duration: 300ms;
  /* 半透明与阴影比位移略早收尾，避免书本尚未翻到位阴影就已淡掉 */
  --book-fade-duration: 520ms;
  --book-shadow-duration: 640ms;
  /* 翻页高光在封面转动稍后才入场，读起来是「书页被掀起来」而非「贴纸划过」 */
  --book-turn-delay: 140ms;
  /* 表单浮现比书本动作略短：书本先落定，表单再逐块铺开收尾 */
  --sheet-enter-duration: 480ms;
  --sheet-part-duration: 440ms;
  /* 登录 / 注册切换翻页：一页翻走、一页翻进，时长与缓动一致 */
  --form-flip-duration: 420ms;
  --form-flip-ease: cubic-bezier(0.4, 0, 0.2, 1);

  position: relative;
  width: 100%;
  min-height: 100dvh;
  display: flex;
  justify-content: center;
  /* 垂直居中交给 .book-stage 的 auto 外边距完成：
     内容高于视口时外边距归零，从顶部开始排，页面可正常滚动，不会裁掉顶部。 */
  align-items: flex-start;
  padding: var(--gutter);
  overflow-x: hidden;
  background:
    radial-gradient(circle at 18% 16%, color-mix(in srgb, var(--accent-primary) 12%, transparent), transparent 30%),
    radial-gradient(circle at 84% 82%, color-mix(in srgb, var(--accent-olive) 10%, transparent), transparent 34%),
    var(--bg-primary);
}

/* 登录页内所有元素统一 border-box：卡片、书本、表单的宽高计算才与
   --book-w / --sheet-w 的设计值一致（否则内边距会额外撑宽卡片）。 */
.login-page :deep(*),
.login-page :deep(*::before),
.login-page :deep(*::after) {
  box-sizing: border-box;
}

.login-page__grain {
  position: fixed;
  inset: 0;
  pointer-events: none;
  opacity: 0.35;
  background-image: repeating-linear-gradient(
    0deg,
    color-mix(in srgb, var(--text-primary) 4%, transparent) 0,
    color-mix(in srgb, var(--text-primary) 4%, transparent) 1px,
    transparent 1px,
    transparent 4px
  );
  mask-image: radial-gradient(circle at 50% 45%, #000 20%, transparent 78%);
}

.book-stage {
  position: relative;
  z-index: 1;
  width: 100%;
  /* auto 外边距：内容比视口高时从顶部开始排（可滚动），
     比视口矮时在剩余空间里垂直居中——与 BlankLayout 的居中策略一致。 */
  margin: auto;
  display: grid;
  place-items: center;
  perspective: 1600px;
}

.book {
  position: relative;
  width: var(--book-w);
  height: var(--book-h);
  transform-style: preserve-3d;
  /* 过渡时长取「目标状态」：基础态写关闭节奏，.is-open 写开启节奏，
     展开慢条斯理、收拢干脆利落。 */
  transition: transform var(--book-close-duration) var(--book-open-ease);
}

/* 展开后把「书本 + 表单」整组左移半个组宽，使这一组正好居中于视口，
   既不会把表单推到右侧被裁切，书本也不会偏出画面。 */
.book-stage.is-open .book {
  transform: translateX(calc((var(--stage-gap) + var(--sheet-w)) / -2));
  transition-duration: var(--book-open-duration);
}

.book__shadow {
  position: absolute;
  z-index: 0;
  left: 6%;
  right: 4%;
  bottom: -22px;
  height: 34px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--text-primary) 24%, transparent);
  filter: blur(18px);
  transform: translateZ(-40px);
  transition: opacity var(--book-close-fade-duration) var(--ease-standard),
    transform var(--book-close-duration) var(--book-open-ease);
}

.book-stage.is-open .book__shadow {
  opacity: 0.5;
  transform: translateZ(-40px) translateX(calc(var(--stage-gap) * -0.5)) scaleX(1.35);
  transition-duration: var(--book-fade-duration), var(--book-open-duration);
}

.book__stack {
  position: absolute;
  z-index: 2;
  inset: 8px 8px 8px 12px;
  transform-style: preserve-3d;
  pointer-events: none;
}

.book__stack i {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border: 1px solid var(--border-default);
  border-radius: 4px 12px 12px 4px;
  background:
    linear-gradient(90deg, color-mix(in srgb, var(--accent-primary) 10%, transparent), transparent 14%),
    repeating-linear-gradient(0deg, color-mix(in srgb, var(--text-primary) 5%, transparent) 0 1px, transparent 1px 26px),
    linear-gradient(115deg, color-mix(in srgb, #e8dfcc 16%, var(--bg-card)), color-mix(in srgb, #e8dfcc 6%, var(--bg-elevated)));
  box-shadow: 4px 6px 16px color-mix(in srgb, var(--text-primary) 12%, transparent);
  transform-origin: left center;
  transition: transform var(--book-close-duration) var(--book-open-ease);
}

.book__stack i:nth-child(1) {
  transform: translate3d(3px, 4px, -6px);
}
.book__stack i:nth-child(2) {
  transform: translate3d(6px, 2px, -12px);
}
.book__stack i:nth-child(3) {
  transform: translate3d(9px, 0, -18px);
}

.book-stage.is-open .book__stack i:nth-child(1) {
  transform: translate3d(8px, 2px, -6px) rotateY(-5deg);
  transition-duration: var(--book-open-duration);
  transition-delay: 90ms;
}
.book-stage.is-open .book__stack i:nth-child(2) {
  transform: translate3d(12px, 0, -12px) rotateY(-9deg);
  transition-duration: var(--book-open-duration);
  transition-delay: 150ms;
}
.book-stage.is-open .book__stack i:nth-child(3) {
  transform: translate3d(16px, -2px, -18px) rotateY(-13deg);
  transition-duration: var(--book-open-duration);
  transition-delay: 210ms;
}

.book__cover {
  position: absolute;
  z-index: 4;
  inset: 0;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 46%, var(--border-default));
  border-radius: 8px 16px 16px 8px;
  background:
    linear-gradient(120deg, color-mix(in srgb, #fff 12%, transparent), transparent 36%),
    repeating-linear-gradient(
      0deg,
      color-mix(in srgb, var(--text-primary) 3%, transparent) 0,
      color-mix(in srgb, var(--text-primary) 3%, transparent) 1px,
      transparent 1px,
      transparent 5px
    ),
    linear-gradient(155deg, var(--bg-elevated), var(--bg-card));
  box-shadow:
    14px 18px 38px color-mix(in srgb, var(--text-primary) 24%, transparent),
    inset 7px 0 14px color-mix(in srgb, var(--text-primary) 18%, transparent),
    inset 0 0 0 1px color-mix(in srgb, #fff 12%, transparent);
  transform-origin: left center;
  transform-style: preserve-3d;
  backface-visibility: hidden;
  transition:
    transform var(--book-close-duration) var(--book-open-ease),
    opacity var(--book-close-fade-duration) var(--ease-standard),
    box-shadow var(--book-close-fade-duration) var(--ease-standard),
    /* 呼吸动画用的 translate / rotate 也纳入过渡：
       展开时停止呼吸，属性回落才不会突然跳一下。 */
    translate 320ms var(--ease-standard),
    rotate 320ms var(--ease-standard);
  animation: book-breathe 6s ease-in-out infinite;
}

.book-stage.is-open .book__cover {
  animation: none;
  transform: rotateY(-68deg);
  box-shadow:
    12px 16px 30px color-mix(in srgb, var(--text-primary) 20%, transparent),
    inset 5px 0 10px color-mix(in srgb, var(--text-primary) 16%, transparent);
  transition-duration:
    var(--book-open-duration),
    var(--book-fade-duration),
    var(--book-shadow-duration),
    320ms,
    320ms;
}

.book__cover-inner {
  position: absolute;
  inset: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  padding: clamp(var(--space-4), calc(var(--book-w) * 0.06), var(--space-8));
  border: 1px solid color-mix(in srgb, var(--accent-primary) 42%, transparent);
  border-radius: 5px 12px 12px 5px;
  text-align: center;
}

.book__cover-inner::before {
  content: '';
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: 7px;
  width: 1px;
  background: color-mix(in srgb, var(--accent-primary) 55%, transparent);
}

.book__cover-inner :deep(.app-logo) {
  flex-direction: column;
  gap: 10px;
  color: var(--text-primary);
}

/* 封面排版随书本宽度联动：小屏自动收紧，大屏自然放大 */
.book__cover-inner :deep(.app-logo__mark) {
  width: clamp(38px, calc(var(--book-w) * 0.145), 58px);
  height: clamp(38px, calc(var(--book-w) * 0.145), 58px);
}

.book__cover-inner :deep(.app-logo__text) {
  font-size: clamp(20px, calc(var(--book-w) * 0.072), 29px);
  letter-spacing: 0.01em;
}

.book__divider {
  width: clamp(38px, calc(var(--book-w) * 0.14), 58px);
  height: 1px;
  background: color-mix(in srgb, var(--accent-primary) 70%, transparent);
}

.book__title {
  font-family: var(--font-display);
  font-size: clamp(19px, calc(var(--book-w) * 0.076), 28px);
  font-weight: 600;
  color: var(--text-primary);
}

.book__hint {
  font-size: clamp(11px, calc(var(--book-w) * 0.042), 13px);
  color: var(--text-muted);
}

.book__open-hit {
  position: absolute;
  z-index: 8;
  inset: 0;
  border: 0;
  border-radius: 8px 16px 16px 8px;
  background: transparent;
  cursor: pointer;
  transform: translateZ(32px);
}

.book__open-hit:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 6px;
}

.book__turn {
  position: absolute;
  z-index: 5;
  inset: 8px 8px 8px 14px;
  border-radius: 4px 12px 12px 4px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--bg-card) 82%, transparent));
  opacity: 0;
  pointer-events: none;
  transform-origin: left center;
}

.book-stage.is-open .book__turn {
  animation: page-turn var(--book-open-duration) var(--book-open-ease) var(--book-turn-delay) both;
}

.auth-sheet {
  position: absolute;
  z-index: 10;
  top: 50%;
  left: calc(100% + var(--stage-gap));
  /* 独立 translate 属性：只负责垂直居中，
     与 Transition 使用的 transform（翻转入场）互不覆盖。 */
  translate: 0 -50%;
  width: var(--sheet-w);
  max-width: calc(100vw - 2 * var(--gutter));
  max-height: calc(100dvh - 2 * var(--gutter));
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: clamp(var(--space-5), 3vw, var(--space-8));
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background:
    linear-gradient(115deg, color-mix(in srgb, #fff 8%, transparent), transparent 32%),
    color-mix(in srgb, var(--bg-card) 92%, transparent);
  box-shadow: var(--shadow-floating);
  backdrop-filter: blur(16px);
  overflow-y: auto;
  overscroll-behavior: contain;
  transform-origin: left center;
}

.auth-sheet::before {
  content: '';
  position: absolute;
  top: 18px;
  bottom: 18px;
  left: 0;
  width: 2px;
  border-radius: var(--radius-full);
  background: linear-gradient(to bottom, transparent, var(--accent-primary), transparent);
}

.auth-sheet__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}
/* 关闭入口拖拽条：仅小屏显示，作为顶部书页热区的视觉提示（不含文字） */
.auth-sheet__handle {
  display: none;
}

.auth-sheet__heading {
  min-width: 0;
}

.auth-sheet__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(19px, calc(var(--sheet-w) * 0.065), 26px);
  font-weight: 600;
  color: var(--text-primary);
}

.book__close-hit {
  position: absolute;
  z-index: 9;
  inset: 0;
  border: 0;
  border-radius: 8px 16px 16px 8px;
  background: transparent;
  cursor: pointer;
  transform: translateZ(34px);
}
.book__close-hit:disabled {
  cursor: not-allowed;
}
.book__close-hit:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 6px;
}

.login-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  border: 1px solid var(--border-default);
}

.login-tabs__item {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 8px 12px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  transition:
    color var(--duration-fast) var(--ease-standard),
    background-color var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard);
}

.login-tabs__item:hover:not(:disabled) {
  color: var(--text-primary);
}

.login-tabs__item.is-active {
  background: var(--bg-card);
  color: var(--accent-primary);
  box-shadow: var(--shadow-card);
}

.login-tabs__item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.auth-sheet__body {
  min-width: 0;
  /* 透视容器：让登录 / 注册切换的 3D 翻页有纵深，
     翻到 90° 时书页近大远小，而不是扁平地左右挤压。 */
  perspective: 1200px;
  /* 高度过渡：与翻页时长一致，切换登录 / 注册时容器高度平滑变化，
     而不是翻到一半突然塌陷、跳高。 */
  transition: height var(--form-flip-duration) var(--form-flip-ease);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.login-form__error {
  min-height: 18px;
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--danger);
  text-align: center;
}

.login-form__notice {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--accent-primary);
  text-align: center;
}

.login-form__submit {
  width: 100%;
  margin-top: var(--space-1);
}

.login-form__submit.base-button--primary {
  background: var(--accent-primary);
  border-color: var(--accent-primary);
  color: var(--accent-contrast, #fff);
}

.login-form__submit.base-button--primary:hover:not(:disabled) {
  filter: brightness(1.05);
}

.login-form__submit.base-button--primary:active:not(:disabled) {
  transform: translateY(0) scale(0.99);
}

.password-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  padding: 4px 6px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
}

.password-toggle:hover {
  color: var(--accent-primary);
}

/* 呼吸动画只作用于独立的 translate / rotate 属性，
   把 transform 完整留给封面的 3D 翻转过渡：
   若用 transform 实现呼吸，翻转与呼吸会互相覆盖，合上时封面会瞬间弹回。 */
@keyframes book-breathe {
  0%,
  100% {
    translate: 0 0;
    rotate: x 0deg;
  }
  50% {
    translate: 0 -6px;
    rotate: x 2deg;
  }
}

@keyframes page-turn {
  0% {
    opacity: 0;
    transform: rotateY(0deg);
  }
  /* 高光峰值后移：书页先被掀起一小段，纸面反光才逐渐铺开 */
  24% {
    opacity: 0.85;
  }
  100% {
    opacity: 0;
    transform: rotateY(-68deg);
  }
}

@keyframes sheet-part-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.auth-sheet > * {
  animation: sheet-part-in var(--sheet-part-duration) var(--ease-emphasized) both;
}
.auth-sheet > :nth-child(1) {
  animation-delay: 40ms;
}
.auth-sheet > :nth-child(2) {
  animation-delay: 110ms;
}
.auth-sheet > :nth-child(3) {
  animation-delay: 180ms;
}
.auth-sheet > :nth-child(4) {
  animation-delay: 250ms;
}

.sheet-enter-active {
  transition:
    opacity var(--sheet-enter-duration) var(--ease-emphasized),
    transform var(--sheet-enter-duration) var(--ease-emphasized);
}

.sheet-leave-active {
  transition:
    opacity 260ms var(--ease-standard),
    transform 260ms var(--ease-standard);
}

.sheet-enter-from {
  opacity: 0;
  transform: translateX(24px) rotateY(-8deg) scale(0.97);
}

.sheet-leave-to {
  opacity: 0;
  transform: translateX(12px) scale(0.98);
}

/* 登录 / 注册切换：3D 翻页。前进（去注册）旧页向左翻走、新页从右翻进；
   后退（回登录）方向相反。backface-visibility 隐藏翻转后的镜像面，
   翻到 ±90° 附近时页面接近消失，与新页自然衔接，不会出现两张纸叠影。 */
.form-flip-forward-enter-active,
.form-flip-forward-leave-active,
.form-flip-backward-enter-active,
.form-flip-backward-leave-active {
  transition:
    opacity var(--form-flip-duration) var(--form-flip-ease),
    transform var(--form-flip-duration) var(--form-flip-ease);
  transform-origin: center center;
  transform-style: preserve-3d;
  backface-visibility: hidden;
}

/* 前进：旧页翻到左侧，新页从右侧翻入 */
.form-flip-forward-leave-to {
  opacity: 0;
  transform: rotateY(-90deg);
}
.form-flip-forward-enter-from {
  opacity: 0;
  transform: rotateY(90deg);
}

/* 后退：旧页翻到右侧，新页从左侧翻入 */
.form-flip-backward-leave-to {
  opacity: 0;
  transform: rotateY(90deg);
}
.form-flip-backward-enter-from {
  opacity: 0;
  transform: rotateY(-90deg);
}

@media (max-width: 900px) {
  /* 小屏：书本与表单改为上下排布（表单回到常规文档流），
     整列由 .book-stage 的 auto 外边距居中；尺寸基准在断点内重新定义，
     保证手机 / 平板上的书本与卡片比例协调。 */
  .login-page {
    --gutter: var(--space-4);
    --book-w: clamp(248px, min(78vw, 60dvh), 400px);
    --book-h: clamp(300px, 56dvh, 460px);
    --sheet-w: var(--book-w);
    padding: var(--gutter);
  }

  .book-stage {
    width: 100%;
  }

  /* 小屏：书本在原地翻成表单——封面翻开淡出，表单卡片接管书本的位置。
     卡片高度随内容增长（超出视口时卡片内部滚动），
     书本容器随之等高，因此闭合与展开两种状态都保持居中。 */
  .book {
    width: var(--book-w);
    height: var(--book-h);
    transform: none;
  }

  .book-stage.is-open .book {
    height: auto;
    min-height: var(--book-h);
    transform: none;
  }

  .book__stack,
  .book__turn {
    opacity: 0;
  }

  .book-stage.is-open .book__cover {
    transform: rotateY(-28deg) translateY(-8px);
    opacity: 0;
    pointer-events: none;
  }

  /* 小屏关闭入口：顶部一条可点击的书页边缘。
     不用文字提示，避免与表单标题重叠；改为与评论面板一致的拖拽条作为视觉提示。 */
  .book__close-hit {
    inset: 0 0 auto;
    height: 28px;
    z-index: 11;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    transform: none;
  }

  /* 拖拽条落在顶部 28px 关闭热区内，仅作视觉提示，点击行为仍由热区承担 */
  .auth-sheet__handle {
    display: block;
    position: absolute;
    top: 10px;
    left: 50%;
    width: 36px;
    height: 4px;
    transform: translateX(-50%);
    border-radius: var(--radius-full);
    background: var(--border-default);
    pointer-events: none;
  }

  /* 表单回到常规文档流：随内容撑高，页面整体可滚动，不再贴顶或溢出 */
  .auth-sheet {
    position: relative;
    top: auto;
    left: auto;
    translate: none;
    width: 100%;
    max-width: 100%;
    max-height: calc(100dvh - 2 * var(--gutter));
    transform-origin: center;
  }

  .sheet-enter-from {
    transform: translateY(18px) scale(0.98);
  }

  /* 展开态阴影跟随卡片宽度，不再按桌面整组宽度拉伸 */
  .book-stage.is-open .book__shadow {
    left: 6%;
    right: 4%;
    width: auto;
    transform: translateZ(-40px);
  }
}

@media (max-width: 560px) {
  /* 书本宽度与封面排版已由 --book-w 统一驱动，这里只做密度上的微调 */
  .auth-sheet {
    padding: var(--space-5);
    gap: var(--space-4);
  }

  .login-tabs__item,
  .password-toggle {
    min-height: 44px;
  }

  .auth-sheet :deep(.base-input__field) {
    min-height: 46px;
  }

  .book__cover-inner {
    inset: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .book__cover,
  .book,
  .book__shadow,
  .book__stack i,
  .book__turn,
  .auth-sheet,
  .auth-sheet > *,
  .login-tabs__item,
  .form-flip-forward-enter-active,
  .form-flip-forward-leave-active,
  .form-flip-backward-enter-active,
  .form-flip-backward-leave-active {
    animation: none !important;
    transition-duration: 0.01ms !important;
    /* 延迟同样要清掉：否则书页仍会拖到 210ms 后才落位，与「立即呈现」的预期相悖 */
    transition-delay: 0.01ms !important;
    animation-delay: 0s !important;
  }
}
</style>
