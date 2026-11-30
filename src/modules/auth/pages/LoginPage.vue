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

const mode = ref<AuthMode>('login')
const showLoginPassword = ref(false)
const showRegisterPassword = ref(false)
const submitting = ref(false)
const busy = computed(() => submitting.value || auth.loading)
const showDevAccount = import.meta.env.DEV

const bookOpen = ref(false)
const sheetVisible = ref(false)
const formHost = ref<HTMLElement | null>(null)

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
  revealTimer = setTimeout(
    () => {
      sheetVisible.value = true
      revealTimer = null
      void nextTick(focusFirstInput)
    },
    reducedMotion() ? 0 : 460,
  )
}

function closeBook(): void {
  if (!bookOpen.value || busy.value) return
  clearMotionTimers()
  sheetVisible.value = false
  closeTimer = setTimeout(
    () => {
      bookOpen.value = false
      closeTimer = null
    },
    reducedMotion() ? 0 : 240,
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
  mode.value = next
  resetErrors()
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
        <span v-if="bookOpen" class="book__close-cue" aria-hidden="true">轻触书页合上</span>

        <div class="book__shadow" aria-hidden="true" />

        <div class="book__stack" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <div class="book__cover" aria-hidden="true">
          <div class="book__cover-inner">
            <span class="book__eyebrow">A quiet place for your thoughts.</span>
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
            <header class="auth-sheet__head">
              <div class="auth-sheet__heading">
                <p class="auth-sheet__kicker">
                  {{ mode === 'login' ? 'Welcome back' : 'New chapter' }}
                </p>
                <h1 id="auth-title" class="auth-sheet__title">
                  {{ mode === 'login' ? '欢迎回来' : '开始记录' }}
                </h1>
                <p class="auth-sheet__sub">
                  {{ mode === 'login' ? '继续整理属于你的想法。' : '创建账号，拥有一处安静的知识空间。' }}
                </p>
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

            <div class="auth-sheet__body">
              <Transition name="form-swap" mode="out-in">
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

            <footer class="auth-sheet__footer">
              <p>一处安静的地方，安放你的想法。</p>
              <p v-if="showDevAccount" class="auth-sheet__dev">开发环境账号：demo / demo1234</p>
            </footer>
          </section>
        </Transition>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  width: 100%;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(var(--space-6), 4vw, var(--space-12));
  overflow-x: hidden;
  background:
    radial-gradient(circle at 18% 16%, color-mix(in srgb, var(--accent-primary) 12%, transparent), transparent 30%),
    radial-gradient(circle at 84% 82%, color-mix(in srgb, var(--accent-olive) 10%, transparent), transparent 34%),
    var(--bg-primary);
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
  width: min(100%, 860px);
  min-height: min(620px, calc(100dvh - 48px));
  display: grid;
  place-items: center;
  perspective: 1600px;
}

.book {
  position: relative;
  width: min(100%, 340px);
  height: clamp(420px, 68dvh, 520px);
  transform-style: preserve-3d;
  transition: transform 760ms var(--ease-emphasized);
}

.book-stage.is-open .book {
  transform: translateX(-22px);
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
  transition: opacity 420ms var(--ease-standard), transform 760ms var(--ease-emphasized);
}

.book-stage.is-open .book__shadow {
  opacity: 0.5;
  transform: translateZ(-40px) translateX(-28px) scaleX(1.35);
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
  transition: transform 760ms var(--ease-emphasized);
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
  transition-delay: 60ms;
}
.book-stage.is-open .book__stack i:nth-child(2) {
  transform: translate3d(12px, 0, -12px) rotateY(-9deg);
  transition-delay: 110ms;
}
.book-stage.is-open .book__stack i:nth-child(3) {
  transform: translate3d(16px, -2px, -18px) rotateY(-13deg);
  transition-delay: 160ms;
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
    transform 760ms var(--ease-emphasized),
    opacity 380ms var(--ease-standard),
    box-shadow 420ms var(--ease-standard);
  animation: book-breathe 6s ease-in-out infinite;
}

.book-stage.is-open .book__cover {
  animation: none;
  transform: rotateY(-68deg);
  box-shadow:
    12px 16px 30px color-mix(in srgb, var(--text-primary) 20%, transparent),
    inset 5px 0 10px color-mix(in srgb, var(--text-primary) 16%, transparent);
}

.book__cover-inner {
  position: absolute;
  inset: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  padding: var(--space-5);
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

.book__cover-inner :deep(.app-logo__mark) {
  width: 46px;
  height: 46px;
}

.book__cover-inner :deep(.app-logo__text) {
  font-size: 25px;
  letter-spacing: 0.01em;
}

.book__eyebrow {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--accent-primary) 86%, var(--text-muted));
}

.book__divider {
  width: 46px;
  height: 1px;
  background: color-mix(in srgb, var(--accent-primary) 70%, transparent);
}

.book__title {
  font-family: var(--font-display);
  font-size: clamp(21px, 3vw, 25px);
  font-weight: 600;
  color: var(--text-primary);
}

.book__hint {
  font-size: 12px;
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
  animation: page-turn 760ms var(--ease-emphasized) 80ms both;
}

.auth-sheet {
  position: absolute;
  z-index: 10;
  top: 0;
  left: calc(100% + 16px);
  width: 360px;
  max-width: calc(100vw - 32px);
  max-height: 100%;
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

.auth-sheet__heading {
  min-width: 0;
}

.auth-sheet__kicker {
  margin: 0 0 var(--space-1);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--accent-primary) 88%, var(--text-muted));
}

.auth-sheet__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(21px, 3vw, 25px);
  font-weight: 600;
  color: var(--text-primary);
}

.auth-sheet__sub {
  margin: var(--space-1) 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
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
.book__close-cue {
  position: absolute;
  z-index: 11;
  left: 18px;
  bottom: 18px;
  padding: 6px 10px;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 28%, var(--border-default));
  border-radius: var(--radius-full);
  background: color-mix(in srgb, var(--bg-card) 82%, transparent);
  color: var(--text-muted);
  font-size: 11px;
  letter-spacing: 0.08em;
  pointer-events: none;
  opacity: 0;
  animation: close-cue-in 420ms var(--ease-emphasized) 520ms both;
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

.auth-sheet__footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding-top: var(--space-2);
  border-top: 1px solid var(--border-default);
  color: var(--text-muted);
  text-align: center;
}

.auth-sheet__footer p {
  margin: 0;
  font-size: 12px;
}

.auth-sheet__dev {
  font-family: var(--font-mono);
  font-size: 11px !important;
  opacity: 0.75;
}

@keyframes book-breathe {
  0%,
  100% {
    transform: translateY(0) rotateX(0deg);
  }
  50% {
    transform: translateY(-6px) rotateX(2deg);
  }
}

@keyframes page-turn {
  0% {
    opacity: 0;
    transform: rotateY(0deg);
  }
  18% {
    opacity: 0.85;
  }
  100% {
    opacity: 0;
    transform: rotateY(-68deg);
  }
}

@keyframes close-cue-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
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
  animation: sheet-part-in 420ms var(--ease-emphasized) both;
}
.auth-sheet > :nth-child(1) {
  animation-delay: 40ms;
}
.auth-sheet > :nth-child(2) {
  animation-delay: 100ms;
}
.auth-sheet > :nth-child(3) {
  animation-delay: 160ms;
}
.auth-sheet > :nth-child(4) {
  animation-delay: 220ms;
}

.sheet-enter-active {
  transition:
    opacity 420ms var(--ease-emphasized),
    transform 420ms var(--ease-emphasized);
}

.sheet-leave-active {
  transition:
    opacity 200ms var(--ease-standard),
    transform 200ms var(--ease-standard);
}

.sheet-enter-from {
  opacity: 0;
  transform: translateX(24px) rotateY(-8deg) scale(0.97);
}

.sheet-leave-to {
  opacity: 0;
  transform: translateX(12px) scale(0.98);
}

.form-swap-enter-active,
.form-swap-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-standard),
    transform var(--duration-base) var(--ease-standard);
}

.form-swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.form-swap-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 900px) {
  .login-page {
    align-items: flex-start;
    padding: var(--space-4);
  }

  .book-stage {
    width: 100%;
    min-height: 0;
    place-items: start center;
  }

  .book-stage.is-open {
    min-height: calc(100dvh - 32px);
  }

  .book {
    width: min(100%, 360px);
    height: clamp(420px, 62dvh, 540px);
    transform: none;
  }

  .book-stage.is-open .book {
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

  .book__close-hit {
    inset: 0 0 auto;
    height: 28px;
    z-index: 11;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    transform: none;
  }

  .book__close-cue {
    top: 5px;
    bottom: auto;
    left: 12px;
    padding: 3px 8px;
    font-size: 10px;
  }

  .auth-sheet {
    left: 0;
    width: 100%;
    max-width: 100%;
    max-height: calc(100dvh - 32px);
  }

  .sheet-enter-from {
    transform: translateY(18px) scale(0.98);
  }
}

@media (max-width: 560px) {
  .book {
    width: min(100%, 340px);
  }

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
    padding: var(--space-4);
  }

  .book__cover-inner :deep(.app-logo__mark) {
    width: 40px;
    height: 40px;
  }

  .book__cover-inner :deep(.app-logo__text) {
    font-size: 22px;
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
  .book__close-cue,
  .login-tabs__item,
  .form-swap-enter-active,
  .form-swap-leave-active {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
