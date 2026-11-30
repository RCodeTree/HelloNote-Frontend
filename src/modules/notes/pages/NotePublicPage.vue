<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseTag from '@/components/common/BaseTag.vue'
import UserAvatar from '@/components/common/UserAvatar.vue'
import EmptyState from '@/components/feedback/EmptyState.vue'
import NoteSocialButtons from '../components/NoteSocialButtons.vue'
import { fetchPublicNote } from '../api/notes.api'
import { mdToHtml } from '../utils/markdown'
import type { PublicNote } from '../types/notes.types'

const route = useRoute()
const router = useRouter()

const noteId = computed(() => {
  const raw = route.params.id
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(value) ? value : 0
})
const note = ref<PublicNote | null>(null)
const loading = ref(false)
const viewMode = ref<'preview' | 'source'>('preview')

const isMarkdown = computed(() => note.value?.format === 'markdown')
const previewHtml = computed(() => (note.value ? mdToHtml(note.value.content || '') : ''))

onMounted(async () => {
  loading.value = true
  try {
    note.value = await fetchPublicNote(noteId.value)
  } catch {
    note.value = null
  } finally {
    loading.value = false
  }
})

function formatDate(value: string): string {
  const d = new Date(value)
  if (isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}
</script>

<template>
  <div class="public-detail">
    <div v-if="loading" class="public-detail__loading">加载中…</div>
    <EmptyState v-else-if="!note" title="笔记不存在或已设为私密" />
    <template v-else>
      <header class="public-detail__head">
        <button type="button" class="public-detail__back" aria-label="返回" @click="router.back()">
          <AppIcon name="chevron-left" :size="18" />
        </button>
        <div class="public-detail__head-actions">
          <div v-if="isMarkdown" class="public-detail__modes" role="group" aria-label="内容视图">
            <button
              type="button"
              :class="{ 'is-active': viewMode === 'preview' }"
              :aria-pressed="viewMode === 'preview'"
              @click="viewMode = 'preview'"
            >
              预览
            </button>
            <button
              type="button"
              :class="{ 'is-active': viewMode === 'source' }"
              :aria-pressed="viewMode === 'source'"
              @click="viewMode = 'source'"
            >
              源码
            </button>
          </div>
          <NoteSocialButtons :note-id="note.id" />
        </div>
      </header>
      <article class="public-detail__article">
        <h1 class="public-detail__title">{{ note.title }}</h1>
        <div class="public-detail__author">
          <UserAvatar :name="note.authorName" :url="note.authorAvatar" :size="32" />
          <span>{{ note.authorName }}</span>
          <time>{{ formatDate(note.updatedAt) }}</time>
        </div>
        <div class="public-detail__tags">
          <BaseTag v-for="t in note.tags" :key="t.id" :label="t.name" :color="t.color" size="sm" />
        </div>
        <div v-if="viewMode === 'source' || !isMarkdown" class="public-detail__source">{{ note.content || '（暂无内容）' }}</div>
        <div v-else class="public-detail__markdown" v-html="previewHtml" />
      </article>
    </template>
  </div>
</template>

<style scoped>
.public-detail {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.public-detail__loading {
  padding: var(--space-6) 0;
  color: var(--text-muted);
  text-align: center;
}
.public-detail__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.public-detail__head-actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}
.public-detail__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-standard), background var(--duration-fast) var(--ease-standard);
}
.public-detail__back:hover {
  color: var(--accent-primary);
  background: var(--bg-secondary);
}
.public-detail__modes {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
}
.public-detail__modes button {
  padding: 5px 12px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-standard), background var(--duration-fast) var(--ease-standard);
}
.public-detail__modes button:hover {
  color: var(--text-primary);
}
.public-detail__modes button.is-active {
  background: var(--bg-card);
  color: var(--accent-primary);
  box-shadow: var(--shadow-card);
}
.public-detail__article {
  padding: var(--space-6);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.public-detail__title {
  margin: 0;
  font-size: clamp(19px, 5.2vw, 24px);
  overflow-wrap: anywhere;
  word-break: break-word;
  color: var(--text-primary);
}
.public-detail__author {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 13px;
  color: var(--text-secondary);
}
.public-detail__author > span:not(:last-child) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.public-detail__author time {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--text-muted);
}
.public-detail__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.public-detail__source {
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}
.public-detail__markdown {
  font-size: 15px;
  line-height: 1.9;
  color: var(--text-primary);
  word-break: break-word;
}
.public-detail__markdown :deep(h1) {
  font-size: 1.6em;
  font-weight: 700;
  margin: 0.8em 0 0.4em;
}
.public-detail__markdown :deep(h2) {
  font-size: 1.35em;
  font-weight: 700;
  margin: 0.8em 0 0.4em;
}
.public-detail__markdown :deep(h3),
.public-detail__markdown :deep(h4) {
  font-size: 1.15em;
  font-weight: 600;
  margin: 0.7em 0 0.3em;
}
.public-detail__markdown :deep(p) {
  margin: 0 0 0.6em;
}
.public-detail__markdown :deep(ul),
.public-detail__markdown :deep(ol) {
  margin: 0 0 0.6em;
  padding-left: 1.6em;
}
.public-detail__markdown :deep(blockquote) {
  margin: 0 0 0.6em;
  padding: 2px 0 2px 14px;
  border-left: 3px solid var(--accent-primary);
  color: var(--text-secondary);
}
.public-detail__markdown :deep(code) {
  padding: 2px 6px;
  border-radius: var(--radius-sm);
  background: var(--bg-secondary);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.9em;
}
.public-detail__markdown :deep(pre) {
  margin: 0 0 0.6em;
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  overflow-x: auto;
}
.public-detail__markdown :deep(pre code) {
  padding: 0;
  background: transparent;
}
.public-detail__markdown :deep(a) {
  color: var(--accent-primary);
}
.public-detail__markdown :deep(hr) {
  margin: 1em 0;
  border: none;
  border-top: 1px solid var(--border-default);
}
.public-detail__markdown :deep(img) {
  max-width: 100%;
  border-radius: var(--radius-md);
}
@media (max-width: 640px) {
  .public-detail__article {
    padding: var(--space-4);
  }
  .public-detail__title {
    font-size: clamp(18px, 5.2vw, 21px);
  }
  .public-detail__markdown {
    font-size: 14px;
  }
  .public-detail__markdown :deep(h1) {
    font-size: 1.4em;
  }
  .public-detail__markdown :deep(h2) {
    font-size: 1.25em;
  }
  .public-detail__head-actions {
    gap: var(--space-2);
  }
  .public-detail__modes button {
    padding: 5px 9px;
  }
}
</style>
