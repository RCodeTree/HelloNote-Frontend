<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDashboard } from '@/modules/dashboard/composables/useDashboard'
import NoteCardItem from '@/modules/dashboard/components/NoteCardItem.vue'
import SkeletonCard from '@/components/feedback/SkeletonCard.vue'
import EmptyState from '@/components/feedback/EmptyState.vue'
import type { NoteSummary } from '@/modules/dashboard/types/dashboard.types'

const router = useRouter()
const { recentNotes, loading, error, reload } = useDashboard()

function timestamp(value: string): number {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

function normalize(note: NoteSummary): NoteSummary {
  return {
    ...note,
    title: note.title?.trim() || '未命名笔记',
    excerpt: note.excerpt?.trim() || '这篇笔记还没有正文。',
  }
}

// 复用面板 Store 已加载的最近笔记，只做首页展示层的截取与兜底。
const notes = computed<NoteSummary[]>(() =>
  recentNotes.value.map(normalize).sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt)).slice(0, 6),
)

function openAll(): void {
  void router.push('/notes')
}
</script>

<template>
  <section class="recent-notes" aria-labelledby="recent-notes-title">
    <div class="home-section-heading">
      <div>
        <h2 id="recent-notes-title" class="home-section-heading__title">最近编辑</h2>
      </div>
      <button type="button" class="home-text-link" @click="openAll">
        查看全部
        <span aria-hidden="true">→</span>
      </button>
    </div>

    <div v-if="loading && !recentNotes.length" class="recent-notes__grid">
      <SkeletonCard v-for="i in 6" :key="i" :lines="3" />
    </div>

    <div v-else-if="error" class="ui-module-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="reload()">重试</button>
    </div>

    <EmptyState v-else-if="!notes.length" title="还没有记录任何笔记" />

    <div v-else class="recent-notes__grid">
      <NoteCardItem v-for="note in notes" :key="note.id" :note="note" />
    </div>
  </section>
</template>

<style scoped>
.recent-notes {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  /* 卡片列数按主栏实际宽度决策（见 HomePage 的容器查询），
     避免侧栏展开时主栏变窄却仍维持两列、卡片被压到 170px。 */
  container-type: inline-size;
  container-name: recent-notes;
}

.home-section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
}

.home-section-heading__title {
  font-family: var(--font-display);
  font-size: clamp(18px, 2.4vw, 22px);
  font-weight: 600;
  color: var(--text-primary);
}

.home-text-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 4px 0;
  border: none;
  background: transparent;
  color: var(--accent-primary);
  font-size: 13px;
  cursor: pointer;
}

.home-text-link:hover {
  text-decoration: underline;
}

.recent-notes__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

@media (max-width: 900px) {
  .recent-notes__grid {
    grid-template-columns: 1fr;
  }
}

/* 主栏窄于阈值时改为单列：卡片宽度不再被挤到难以阅读 */
@container recent-notes (max-width: 520px) {
  .recent-notes__grid {
    grid-template-columns: 1fr;
  }
}
</style>
