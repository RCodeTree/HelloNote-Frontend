<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/common/AppIcon.vue'
import AppSkeleton from '@/components/feedback/AppSkeleton.vue'
import BaseTag from '@/components/common/BaseTag.vue'
import { fetchNotes } from '@/modules/notes/api/notes.api'
import { mdToExcerpt } from '@/modules/notes/utils/markdown'
import type { Note } from '@/modules/notes/types/notes.types'

const router = useRouter()
const notes = ref<Note[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
let alive = true

function timestamp(value: string): number {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
}

function excerpt(content: string): string {
  // 剥离 Markdown 标记，避免预览直接暴露 `**`、`#` 等源码
  return mdToExcerpt(content, 90) || '这篇笔记还没有正文。'
}

/**
 * 标题按分隔符（下划线 / 连字符 / 斜杠）切成可换行片段。
 * 长英文标识符（如 fastapi_spring_boot_developer_guide）因此在
 * 分隔符处换行，而不是被从中间硬切成两截。
 */
function titleSegments(title: string): string[] {
  const text = title?.trim() || '未命名笔记'
  // 按分隔符切分：分隔符本身作为独立片段保留，
  // 其后插入换行点，使长标识符在分隔符处折行而非从中间断开
  const raw = text.split(/([_\-/])/).filter((part) => part.length > 0)
  const segments: string[] = []
  for (let i = 0; i < raw.length; i += 1) {
    const part = raw[i]
    segments.push(part)
    // 分隔符后面留出换行机会
    if (i + 1 < raw.length && /^[_\-/]$/.test(part)) {
      segments.push('')
    }
  }
  return segments
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  notes.value = []

  try {
    const { items } = await fetchNotes({ limit: 100 })
    if (!alive) return
    notes.value = items
      .filter((note) => note.isPinned)
      .sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt))
      .slice(0, 5)
  } catch {
    if (alive) error.value = '置顶笔记加载失败，请稍后重试。'
  } finally {
    if (alive) loading.value = false
  }
}

function openNote(id: number): void {
  void router.push(`/notes/${id}/edit`)
}

onMounted(() => {
  void load()
})

onUnmounted(() => {
  alive = false
})
</script>

<template>
  <section
    v-if="loading || error || notes.length"
    class="pinned-notes glass-panel"
    aria-labelledby="pinned-notes-title"
  >
    <div class="pinned-notes__heading">
      <h2 id="pinned-notes-title" class="pinned-notes__title">
        <AppIcon name="pin" :size="16" />
        置顶笔记
      </h2>
    </div>

    <div v-if="loading" class="pinned-notes__list" aria-label="置顶笔记加载中">
      <div v-for="i in 2" :key="i" class="pinned-notes__skeleton">
        <AppSkeleton width="70%" height="0.9rem" />
        <AppSkeleton width="100%" height="0.75rem" />
        <AppSkeleton width="50%" height="0.7rem" />
      </div>
    </div>

    <div v-else-if="error" class="ui-module-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="load()">重试</button>
    </div>

    <div v-else class="pinned-notes__list">
      <article
        v-for="note in notes"
        :key="note.id"
        class="pinned-notes__item"
        role="button"
        tabindex="0"
        @click="openNote(note.id)"
        @keydown.enter="openNote(note.id)"
      >
        <h3 class="pinned-notes__item-title">
          <template v-for="(segment, index) in titleSegments(note.title)" :key="index">
            {{ segment }}<wbr v-if="segment === ''" />
          </template>
        </h3>
        <p class="pinned-notes__item-excerpt">{{ excerpt(note.content) }}</p>
        <div class="pinned-notes__item-foot">
          <div class="pinned-notes__tags">
            <BaseTag
              v-for="tag in note.tags.slice(0, 2)"
              :key="tag.id"
              :label="tag.name"
              :color="tag.color"
              size="sm"
            />
          </div>
          <time class="font-mono">{{ formatDate(note.updatedAt) }}</time>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.pinned-notes {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border-radius: var(--radius-xl);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  box-shadow: var(--shadow-card);
  min-width: 0;
}
.pinned-notes__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pinned-notes__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
}

.pinned-notes__title :deep(.app-icon) {
  color: var(--accent-primary);
}

.pinned-notes__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.pinned-notes__item {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-card);
  cursor: pointer;
  transition:
    border-color var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}

.pinned-notes__item:hover {
  border-color: var(--accent-primary);
  transform: translateY(-1px);
}

.pinned-notes__item:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}

.pinned-notes__item-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.4;
  /* 长英文标题（如 fastapi_spring_boot_developer_guide）在窄栏里
     不再从中间硬断成两截，而是整词换行 */
  overflow-wrap: break-word;
  word-break: normal;
}

.pinned-notes__item-excerpt {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: break-word;
}

.pinned-notes__item-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.pinned-notes__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.pinned-notes__item-foot time {
  font-size: 11px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.pinned-notes__skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-card);
}

</style>
