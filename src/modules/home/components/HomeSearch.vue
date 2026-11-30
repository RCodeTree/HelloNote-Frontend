<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseSelect from '@/components/common/BaseSelect.vue'
import { fetchTags } from '@/modules/notes/api/notes.api'
import type { Tag } from '@/modules/notes/types/notes.types'

const router = useRouter()
const auth = useAuthStore()

const keyword = ref('')
const selectedTag = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const tags = ref<Tag[]>([])
let alive = true

const canSubmit = computed(() => keyword.value.trim().length > 0 || selectedTag.value !== '')

const tagOptions = computed(() => [
  { value: '', label: '全部标签' },
  ...tags.value.map((tag) => ({ value: String(tag.id), label: tag.name })),
])

function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    inputEl.value?.focus()
    inputEl.value?.select()
  }
}

function submit(): void {
  if (!canSubmit.value) return

  const query: Record<string, string> = {}
  const search = keyword.value.trim()
  if (search) query.search = search
  if (selectedTag.value) query.tag = selectedTag.value

  void router.push({ name: 'notes', query })
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
  if (!auth.isAuthenticated) return

  void fetchTags()
    .then((items) => {
      if (alive) tags.value = items
    })
    .catch(() => {
      // 标签筛选是辅助能力，失败时保留标题/正文搜索，不打断首页。
    })
})

onUnmounted(() => {
  alive = false
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <section class="home-search glass-panel" aria-labelledby="home-search-title">
    <div class="home-search__heading">
      <div>
        <h2 id="home-search-title" class="home-search__title">快速找到一段想法</h2>
        <p class="home-search__sub">搜索标题与正文，也可以按标签筛选。</p>
      </div>
      <span class="home-search__shortcut" aria-hidden="true">
        <kbd>Ctrl</kbd><span>+</span><kbd>K</kbd>
      </span>
    </div>

    <form class="home-search__form" @submit.prevent="submit">
      <label class="home-search__field">
        <AppIcon name="search" :size="18" class="home-search__field-icon" />
        <input
          ref="inputEl"
          v-model="keyword"
          type="search"
          placeholder="搜索笔记标题或正文…"
          aria-label="搜索笔记标题或正文"
        />
      </label>

      <BaseSelect
        v-model="selectedTag"
        class="home-search__tag-field"
        :options="tagOptions"
        aria-label="按标签筛选"
      />

      <BaseButton type="submit" :disabled="!canSubmit">搜索</BaseButton>
    </form>
  </section>
</template>

<style scoped>
.home-search {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: clamp(var(--space-5), 3vw, var(--space-8));
  border-radius: var(--radius-xl);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  box-shadow: var(--shadow-card);
}

.home-search__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.home-search__title {
  font-family: var(--font-display);
  font-size: clamp(18px, 2.4vw, 22px);
  font-weight: 600;
  color: var(--text-primary);
}

.home-search__sub {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-muted);
}

.home-search__shortcut {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  padding: 5px 9px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-card);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
}

.home-search__shortcut kbd {
  font: inherit;
}

.home-search__form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(130px, 170px) auto;
  gap: var(--space-3);
  align-items: stretch;
}

.home-search__field {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
}

.home-search__field-icon {
  position: absolute;
  left: 14px;
  color: var(--text-muted);
  pointer-events: none;
}

.home-search__field input {
  width: 100%;
  min-width: 0;
  height: 42px;
  padding: 0 var(--space-4) 0 42px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background: var(--bg-card);
  color: var(--text-primary);
  font-family: var(--font-body);
  font-size: 14px;
  outline: none;
  transition:
    border-color var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard);
}

.home-search__field input::placeholder {
  color: var(--text-muted);
}

.home-search__field input:focus {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-primary) 18%, transparent);
}

.home-search__tag-field {
  min-width: 0;
}

.home-search__tag-field :deep(.base-select__trigger) {
  height: 42px;
  padding: 0 var(--space-4);
  background: var(--bg-card);
}

.home-search__tag-field :deep(.base-select__menu) {
  z-index: 70;
  left: 0;
  min-width: 0;
  width: min(260px, 100%);
}

.home-search__tag-field :deep(.base-select__option > span) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.home-search__form :deep(.base-button) {
  padding-inline: var(--space-5);
}

.home-search__form :deep(.base-button--primary) {
  background: var(--accent-primary);
  border-color: var(--accent-primary);
  color: var(--accent-contrast, #fff);
}

@media (max-width: 760px) {
  .home-search__form {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .home-search__field {
    grid-column: 1 / -1;
  }
}

@media (max-width: 480px) {
  .home-search__shortcut {
    display: none;
  }

  .home-search__form {
    grid-template-columns: 1fr;
  }
}
</style>
