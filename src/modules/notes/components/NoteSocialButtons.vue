<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/common/AppIcon.vue'
import NoteComments from './NoteComments.vue'
import { useCommentStore } from '../stores/comment.store'

const props = defineProps<{ noteId: number }>()

const store = useCommentStore()
const { commentsByNote, likeByNote, likingByNote, commentReadBaseByNote, error } = storeToRefs(store)

// 评论悬浮框展开状态（点赞改为按钮直接切换，无浮层）
const commentsOpen = ref(false)
const rootEl = ref<HTMLElement | null>(null)

const comments = computed(() => commentsByNote.value[props.noteId] ?? [])
const likeState = computed(
  () => likeByNote.value[props.noteId] ?? { likeCount: 0, likedByMe: false },
)
const liking = computed(() => likingByNote.value[props.noteId] === true)

// 未读新评论数：当前评论数 - 已读基线；无未读则不显示角标
const unreadComments = computed(() => {
  const list = comments.value
  const base = commentReadBaseByNote.value[props.noteId] ?? list.length
  return Math.max(0, list.length - base)
})

// 浮层关闭时轮询评论，新评论到达即出现未读角标
let pollTimer: number | undefined

function startPoll(): void {
  stopPoll()
  pollTimer = window.setInterval(() => {
    if (!commentsOpen.value) void store.load(props.noteId)
  }, 10000)
}

function stopPoll(): void {
  if (pollTimer !== undefined) {
    clearInterval(pollTimer)
    pollTimer = undefined
  }
}

watch(
  () => props.noteId,
  (id) => {
    commentsOpen.value = false
    void store.load(id)
    void store.loadLike(id)
    startPoll()
  },
  { immediate: true },
)

// 小屏底部抽屉打开时锁定背景滚动，关闭后恢复
let prevOverflow = ''
watch(commentsOpen, (open) => {
  if (window.innerWidth > 640) return
  if (open) {
    prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = prevOverflow
  }
})

// 打开评论浮层即视为已读，未读角标清零
function toggleComments(): void {
  commentsOpen.value = !commentsOpen.value
  if (commentsOpen.value) store.markCommentsRead(props.noteId)
}

function close(): void {
  commentsOpen.value = false
}

async function onLike(): Promise<void> {
  // 点赞直接切换（再次点击取消），带防抖避免重复请求
  if (liking.value) return
  await store.toggleLike(props.noteId)
}

// 点击组件外部时关闭悬浮框
function onDocClick(e: MouseEvent): void {
  if (rootEl.value && !rootEl.value.contains(e.target as Node)) close()
}
function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') close()
}
onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.body.style.overflow = prevOverflow
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
  stopPoll()
})
</script>

<template>
  <div ref="rootEl" class="social">
    <!-- 评论图标：仅在有未读新评论时显示角标。点击展开评论悬浮框 -->
    <button
      type="button"
      class="social__btn"
      :class="{ 'is-active': commentsOpen }"
      :title="commentsOpen ? '收起评论' : '评论'"
      :aria-expanded="commentsOpen"
      @click.stop="toggleComments"
    >
      <AppIcon name="message" :size="18" />
      <span v-if="unreadComments" class="social__badge">{{ unreadComments }}</span>
    </button>

    <!-- 点赞图标：直接点击切换点赞/取消，带数量角标 -->
    <button
      type="button"
      class="social__btn social__btn--like"
      :class="{ 'is-liked': likeState.likedByMe }"
      :title="likeState.likedByMe ? '取消点赞' : '点赞'"
      :disabled="liking"
      @click.stop="onLike"
    >
      <AppIcon name="heart" :size="18" />
      <span v-if="likeState.likeCount" class="social__badge">{{ likeState.likeCount }}</span>
    </button>

    <!-- 评论面板：桌面端浮层，小屏从屏幕底部升起 -->
    <Teleport to="body">
      <Transition name="comment-backdrop">
        <div v-if="commentsOpen" class="social__backdrop" @click="close" />
      </Transition>
      <Transition name="comment-pop">
        <div v-if="commentsOpen" class="social__pop social__pop--comments" @click.stop>
          <div class="social__sheet-handle" aria-hidden="true" />
          <NoteComments :note-id="noteId" />
        </div>
      </Transition>
    </Teleport>

    <p v-if="error && commentsOpen" class="social__error">{{ error }}</p>
  </div>
</template>

<style scoped>
.social {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-1);
}
.social__btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-standard);
}
.social__btn:hover {
  background: var(--bg-secondary);
  color: var(--text-primary);
}
.social__btn.is-active {
  color: var(--accent-primary);
  background: var(--bg-secondary);
}
.social__btn--like.is-liked {
  color: var(--accent-danger);
}
.social__btn--like.is-liked :deep(.app-icon) {
  fill: currentColor;
}
.social__badge {
  position: absolute;
  top: -2px;
  right: -2px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
  background: var(--accent-primary);
  color: #fff;
  font-size: 10px;
  line-height: 1;
  font-weight: 600;
}
.social__btn--like.is-liked .social__badge {
  background: var(--accent-danger);
}

/* 悬浮框：定位在按钮下方右侧，层级高于正文，玻璃卡片风格与导出菜单一致 */
.social__pop {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 80;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-floating);
}
.social__pop--comments {
  width: min(440px, calc(100vw - 32px));
  max-height: min(560px, calc(100dvh - 120px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transform-origin: top right;
}
/* 评论浮层跃动弹出：从上方落下并回弹 */
.comment-pop-enter-active {
  animation: comment-pop-in 420ms cubic-bezier(0.18, 0.89, 0.32, 1.28) both;
}
.comment-pop-leave-active {
  transition: opacity 180ms var(--ease-standard), transform 180ms var(--ease-standard);
}
.comment-pop-enter-from {
  opacity: 0;
}
.comment-pop-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.97);
}
@keyframes comment-pop-in {
  0% {
    opacity: 0;
    transform: translateY(-18px) scale(0.94);
  }
  60% {
    opacity: 1;
    transform: translateY(4px) scale(1.01);
  }
  80% {
    transform: translateY(-2px) scale(0.995);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .comment-pop-enter-active {
    animation: none;
  }
  .comment-pop-leave-active {
    transition: none;
  }
}
.social__error {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 80;
  margin: 0;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  background: var(--danger);
  color: #fff;
  font-size: 12px;
  white-space: nowrap;
}

/* 悬浮框内评论区的内边距微调：列表可滚动 */
.social__pop--comments :deep(.comments) {
  padding: var(--space-4);
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}

/* 遮罩与抽屉拖拽条：仅小屏底部抽屉形态显示 */
.social__backdrop {
  display: none;
}
.social__sheet-handle {
  display: none;
}
.comment-backdrop-enter-active,
.comment-backdrop-leave-active {
  transition: opacity 240ms var(--ease-standard);
}
.comment-backdrop-enter-from,
.comment-backdrop-leave-to {
  opacity: 0;
}
@keyframes comment-sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@media (max-width: 640px) {
  .social__backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 99;
    background: rgb(0 0 0 / 55%);
  }
  .social__pop--comments {
    position: fixed;
    top: auto;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    max-height: 78dvh;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    border-bottom: none;
    z-index: 100;
    transform-origin: bottom center;
  }
  .social__sheet-handle {
    display: block;
    width: 36px;
    height: 4px;
    margin: 8px auto 0;
    flex-shrink: 0;
    border-radius: var(--radius-full);
    background: var(--border-default);
  }
  /* 覆盖桌面端的跃动动画：改为从底部升起 */
  .comment-pop-enter-active {
    animation: comment-sheet-in 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .comment-pop-leave-active {
    transition: transform 240ms var(--ease-standard), opacity 240ms var(--ease-standard);
  }
  .comment-pop-leave-to {
    transform: translateY(100%);
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .comment-backdrop-enter-active,
  .comment-backdrop-leave-active {
    transition: none;
  }
  .comment-pop-enter-active {
    animation: none;
  }
  .comment-pop-leave-active {
    transition: none;
  }
}

@media (max-width: 640px) {
  .social__btn {
    width: 32px;
    height: 32px;
  }
}
</style>
