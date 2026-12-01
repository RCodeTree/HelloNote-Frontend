<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/vue'
import { storeToRefs } from 'pinia'
import { useNotesStore } from '../stores/notes.store'
import type { NoteCreatePayload, NoteFormat, Tag } from '../types/notes.types'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseTag from '@/components/common/BaseTag.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import TagSelect from '../components/TagSelect.vue'
import EditorToolbar, { type ToolCommand } from '../components/EditorToolbar.vue'
import NoteSocialButtons from '../components/NoteSocialButtons.vue'
import { mdToHtml } from '../utils/markdown'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const store = useNotesStore()
const toast = useToast()
const { notes, tags, current, currentLoading, saving, error } = storeToRefs(store)

const noteId = computed<number | null>(() => {
  const raw = route.params.id
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(n) ? n : null
})
const isEdit = computed(() => noteId.value !== null)

const form = reactive({
  title: '',
  content: '',
  format: 'markdown' as NoteFormat,
  isPinned: false,
  isPublic: false,
  tagIds: [] as number[],
})

// 快照必须是响应式 ref：保存成功后仅快照变化、form 不变时，
// dirty 计算属性才会重新求值（普通变量不会触发，导致“未保存”不消失、按钮仍可点击）。
const snapshot = ref('')

const dirty = computed(() => JSON.stringify({ ...form }) !== snapshot.value)

/** 保存状态文案：保存中 / 未保存 / 已保存 */
const saveState = computed(() => (saving.value ? '保存中…' : dirty.value ? '未保存' : '已保存'))

function takeSnapshot(): void {
  snapshot.value = JSON.stringify({ ...form })
}

function fillFromNote(note: {
  title: string
  content: string
  format?: NoteFormat
  isPinned: boolean
  isPublic?: boolean
  tags: { id: number }[]
}): void {
  form.title = note.title
  form.content = note.content
  form.format = note.format ?? 'markdown'
  form.isPinned = note.isPinned
  form.isPublic = note.isPublic ?? false
  form.tagIds = note.tags.map((t) => t.id)
  // 纯文本笔记不应停留在预览态
  showPreview.value = form.format === 'markdown' ? showPreview.value : false
  takeSnapshot()
}

function resetForm(): void {
  form.title = ''
  form.content = ''
  form.format = 'markdown'
  form.isPinned = false
  form.isPublic = false
  form.tagIds = []
  showPreview.value = false
  takeSnapshot()
}

async function loadTarget(): Promise<void> {
  if (noteId.value === null) {
    store.clearCurrent()
    resetForm()
    return
  }
  // 已在列表缓存中则直接回填，同时后台刷新详情
  const cached = store.notes.find((n) => n.id === noteId.value)
  const note = (await store.loadNote(noteId.value)) ?? cached
  if (note) fillFromNote(note)
  else resetForm()
}

onMounted(() => {
  // 笔记切换下拉与标签选择器都需要基础数据
  if (!store.notes.length) void store.loadNotes()
  if (!store.tags.length) void store.loadTags()
  void loadTarget()
})

// 路由参数变化（下拉切换笔记）时重新加载
watch(noteId, () => void loadTarget())

// —— 未保存离场守卫：有修改未保存时，用模态框提醒而不是静默丢失 ——
// 文本域改为固定高度 + 内部滚动后不再依赖 autosize，故此处仅做离场拦截。
const unsavedOpen = ref(false)
let unsavedResolve: ((proceed: boolean) => void) | null = null

function requestUnsavedGuard(): Promise<boolean> {
  unsavedOpen.value = true
  return new Promise((resolve) => {
    unsavedResolve = resolve
  })
}
function finishUnsaved(proceed: boolean): void {
  unsavedOpen.value = false
  unsavedResolve?.(proceed)
  unsavedResolve = null
}
function cancelUnsaved(): void {
  finishUnsaved(false)
}
function discardUnsaved(): void {
  finishUnsaved(true)
}
async function saveAndLeave(): Promise<void> {
  await onSave()
  finishUnsaved(true)
}

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true
  return requestUnsavedGuard()
})
onBeforeRouteUpdate(async () => {
  if (!dirty.value) return true
  return requestUnsavedGuard()
})

async function onSave(): Promise<void> {
  if (saving.value) return
  if (!form.title.trim()) {
    store.error = '请填写标题'
    return
  }
  const payload: NoteCreatePayload = {
    title: form.title.trim(),
    content: form.content,
    format: form.format,
    isPinned: form.isPinned,
    isPublic: form.isPublic,
    tagIds: form.tagIds,
  }
  if (isEdit.value && noteId.value !== null) {
    const note = await store.submitUpdate(noteId.value, payload)
    if (note) takeSnapshot()
  } else {
    const note = await store.submitCreate(payload)
    if (note) {
      takeSnapshot()
      await router.replace(`/notes/${note.id}/edit`)
    }
  }
}

function onKeydown(e: KeyboardEvent): void {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    if (dirty.value && !saving.value) void onSave()
  }
}

// —— 删除：应用内确认弹窗替代原生 confirm，删除成功后 toast 提示 ——
const deleteOpen = ref(false)

function requestDelete(): void {
  if (noteId.value === null) return
  deleteOpen.value = true
}

async function onDelete(): Promise<void> {
  if (noteId.value === null) return
  deleteOpen.value = false
  const ok = await store.remove(noteId.value)
  if (ok) {
    toast.success('笔记已删除')
    await router.push('/notes')
  } else {
    toast.error(error.value || '删除失败，请重试')
  }
}

function togglePinLocal(): void {
  form.isPinned = !form.isPinned
}

function togglePublicLocal(): void {
  form.isPublic = !form.isPublic
}

// —— 导出笔记到本地：生成文件 → Blob → 浏览器原生「另存为」对话框（用户自行选择保存路径） ——
type ExportFormat = 'md' | 'html' | 'txt'
const exportFormats: { value: ExportFormat; label: string; ext: string; mime: string }[] = [
  { value: 'md', label: 'Markdown (.md)', ext: 'md', mime: 'text/markdown' },
  { value: 'html', label: 'HTML 网页 (.html)', ext: 'html', mime: 'text/html' },
  { value: 'txt', label: '纯文本 (.txt)', ext: 'txt', mime: 'text/plain' },
]

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  )
}

function safeFilename(title: string, ext: string): string {
  const base = (title || 'untitled')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .slice(0, 80)
  return `${base || 'untitled'}.${ext}`
}

function buildExportContent(fmt: ExportFormat): string {
  if (fmt === 'txt') return form.content
  if (fmt === 'md') {
    return form.title ? `# ${form.title}\n\n${form.content}` : form.content
  }
  // HTML：复用项目内已转义渲染结果，包装成可独立打开的网页
  const body = mdToHtml(form.content || '*（空笔记）*')
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(form.title || '笔记')}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans SC',sans-serif;max-width:760px;margin:40px auto;padding:0 16px;line-height:1.8;color:#222}
  h1,h2,h3{line-height:1.4}
  img{max-width:100%}
  pre{background:#f5f5f5;padding:12px;border-radius:8px;overflow:auto}
  code{background:#f5f5f5;padding:2px 4px;border-radius:4px}
  blockquote{border-left:3px solid #ccc;margin:0;padding-left:12px;color:#666}
  table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:6px 10px}
</style>
</head>
<body>
<h1>${escapeHtml(form.title || '笔记')}</h1>
${body}
</body>
</html>`
}

function exportNote(fmt: ExportFormat): void {
  const item = exportFormats.find((f) => f.value === fmt)
  if (!item) return
  const filename = safeFilename(form.title, item.ext)
  const content = buildExportContent(fmt)
  const blob = new Blob([content], { type: `${item.mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename // 浏览器据此弹出原生「另存为」对话框，用户可选择本地保存路径
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  toast.success(`已导出：${filename}`)
}

/** 内联新建标签，成功后由 TagSelect 自动勾选 */
async function handleCreateTag(name: string): Promise<Tag | null> {
  return store.addTag(name)
}

// —— 笔记切换下拉（基于 Headless UI Menu：自动处理展开/收起、键盘导航与点击外部关闭） ——
function switchTo(id: number): void {
  if (id !== noteId.value) void router.push(`/notes/${id}/edit`)
}

function goCreate(): void {
  if (!isEdit.value) return
  void router.push('/notes/new')
}

// —— 正文文本域引用：编辑区内部滚动（固定高度 + overflow），不再使用 autosize 撑高 ——
const contentEl = ref<HTMLTextAreaElement | null>(null)

// —— 标题文本域引用：自适应高度，长标题在窄屏换行完整显示 ——
const titleEl = ref<HTMLTextAreaElement | null>(null)

/** 标题自适应高度：内容变化后按 scrollHeight 撑开，避免固定高度裁切长标题 */
function resizeTitle(): void {
  const el = titleEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

// 切换笔记 / 首次载入后标题内容会整体替换，需同步一次高度
watch(
  () => form.title,
  () => void nextTick(resizeTitle),
)
onMounted(() => void nextTick(resizeTitle))

// —— 富文本操作：格式区分 + Markdown 快捷插入 + 实时预览 ——
// 预览仅对需要解析的格式（Markdown）可用；纯文本「所写即所见」，无需预览。
const showPreview = ref(false)
const previewHtml = computed(() =>
  showPreview.value && form.format === 'markdown' ? mdToHtml(form.content) : '',
)

/** 切换内容格式：转纯文本时退出预览（无可解析内容） */
function onFormatChange(format: NoteFormat): void {
  if (form.format === format) return
  form.format = format
  if (format === 'text') showPreview.value = false
}

// —— 滚动条「滚动时才出现」：滚动期间给编辑区/预览区加 is-scrolling，停顿后移除（默认隐藏） ——
let scrollHideTimer: ReturnType<typeof setTimeout> | null = null
function onAreaScroll(e: Event): void {
  const el = e.target as HTMLElement
  if (!el) return
  el.classList.add('is-scrolling')
  if (scrollHideTimer) clearTimeout(scrollHideTimer)
  scrollHideTimer = setTimeout(() => el.classList.remove('is-scrolling'), 900)
}

/** 应用内容与选区：写入后等 DOM 更新再聚焦恢复选区（编辑区固定高度内部滚动，无需重算高度） */
function commitContent(next: string, selStart: number, selEnd: number): void {
  form.content = next
  void nextTick(() => {
    const el = contentEl.value
    if (!el) return
    el.focus()
    el.setSelectionRange(selStart, selEnd)
  })
}

/** 选区包裹语法（粗体/斜体/删除线/行内代码），已包裹则取消 */
function surroundSelection(prefix: string, suffix = prefix, placeholder: string): void {
  const el = contentEl.value
  if (!el) return
  const { selectionStart: s, selectionEnd: e } = el
  const sel = form.content.slice(s, e)
  if (sel.startsWith(prefix) && sel.endsWith(suffix) && sel.length >= prefix.length + suffix.length) {
    const inner = sel.slice(prefix.length, sel.length - suffix.length)
    commitContent(
      form.content.slice(0, s) + inner + form.content.slice(e),
      s,
      s + inner.length,
    )
    return
  }
  const inner = sel || placeholder
  commitContent(
    form.content.slice(0, s) + prefix + inner + suffix + form.content.slice(e),
    s + prefix.length,
    s + prefix.length + inner.length,
  )
}

/** 对选区覆盖的整行做转换（标题/引用/列表），带前缀互斥与切换 */
function transformLines(transform: (line: string, index: number) => string): void {
  const el = contentEl.value
  if (!el) return
  const value = form.content
  const lineStart = value.lastIndexOf('\n', el.selectionStart - 1) + 1
  let lineEnd = value.indexOf('\n', el.selectionEnd)
  if (lineEnd === -1) lineEnd = value.length
  const lines = value.slice(lineStart, lineEnd).split('\n')
  const nextLines = lines.map(transform)
  const block = nextLines.join('\n')
  commitContent(value.slice(0, lineStart) + block + value.slice(lineEnd), lineStart, lineStart + block.length)
}

/** 清除行首已有的 Markdown 前缀 */
function stripLinePrefix(line: string): string {
  return line.replace(/^#{1,6}\s+|^>\s+|^[-*+]\s+|^\d+[.)]\s+/, '')
}

function applyCommand(cmd: ToolCommand): void {
  if (cmd === 'preview') {
    // 纯文本无需解析预览（工具栏已禁用，这里兜底）
    if (form.format !== 'markdown') return
    showPreview.value = !showPreview.value
    return
  }
  const el = contentEl.value
  if (!el) return
  const value = form.content
  const { selectionStart: s, selectionEnd: e } = el

  switch (cmd) {
    case 'bold':
      surroundSelection('**', '**', '加粗文字')
      break
    case 'italic':
      surroundSelection('*', '*', '斜体文字')
      break
    case 'strike':
      surroundSelection('~~', '~~', '删除文字')
      break
    case 'code': {
      const sel = value.slice(s, e)
      if (sel.includes('\n')) {
        commitContent(
          value.slice(0, s) + '```\n' + sel + '\n```' + value.slice(e),
          s + 4,
          s + 4 + sel.length,
        )
      } else {
        surroundSelection('`', '`', 'code')
      }
      break
    }
    case 'link': {
      const text = value.slice(s, e) || '链接文字'
      const inserted = `[${text}](https://)`
      commitContent(value.slice(0, s) + inserted + value.slice(e), s + text.length + 3, s + text.length + 11)
      break
    }
    case 'h1':
      transformLines((line) => {
        const bare = stripLinePrefix(line)
        return line.startsWith('# ') ? bare : `# ${bare}`
      })
      break
    case 'h2':
      transformLines((line) => {
        const bare = stripLinePrefix(line)
        return line.startsWith('## ') ? bare : `## ${bare}`
      })
      break
    case 'quote':
      transformLines((line) => (line.startsWith('> ') ? stripLinePrefix(line) : `> ${stripLinePrefix(line)}`))
      break
    case 'ul':
      transformLines((line) => (line.startsWith('- ') ? stripLinePrefix(line) : `- ${stripLinePrefix(line)}`))
      break
    case 'ol':
      transformLines((line, i) => (line.startsWith(`${i + 1}. `) ? stripLinePrefix(line) : `${i + 1}. ${stripLinePrefix(line)}`))
      break
    case 'hr': {
      const insert = '\n\n---\n\n'
      commitContent(value.slice(0, e) + insert + value.slice(e), e + insert.length, e + insert.length)
      break
    }
  }
}

function formatDate(value: string | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  return isNaN(d.getTime())
    ? value
    : d.toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <div class="editor" @keydown="onKeydown">
    <!-- 顶栏：返回 / 笔记切换下拉 / 保存状态与操作 -->
    <header class="editor__topbar">
      <div class="editor__topbar-left">
        <button class="editor__iconbtn" aria-label="返回列表" @click="router.push('/notes')">
          <AppIcon name="chevron-left" :size="18" />
        </button>
        <span class="editor__divider" />

        <!-- 笔记切换下拉：展示当前笔记，可直接选择其他笔记编辑 -->
        <Menu v-slot="{ open }" as="div" class="switcher">
          <MenuButton class="switcher__trigger">
            <span class="switcher__title">{{ isEdit ? current?.title || '加载中…' : '新建笔记' }}</span>
            <AppIcon name="chevron-down" :size="14" class="switcher__chevron" :class="{ 'is-open': open }" />
          </MenuButton>
          <Transition name="pop">
            <MenuItems class="switcher__menu">
              <MenuItem as="button" class="switcher__item switcher__item--create" @click="goCreate">
                <AppIcon name="plus" :size="15" />
                <span>新建笔记</span>
              </MenuItem>
              <div v-if="notes.length" class="switcher__list">
                <MenuItem
                  v-for="n in notes"
                  :key="n.id"
                  as="button"
                  class="switcher__item"
                  :class="{ 'is-active': n.id === noteId }"
                  @click="switchTo(n.id)"
                >
                  <AppIcon v-if="n.isPinned" name="pin" :size="13" class="switcher__pin" />
                  <span class="switcher__item-title">{{ n.title || '（无标题）' }}</span>
                </MenuItem>
              </div>
              <p v-else class="switcher__empty">暂无其他笔记</p>
            </MenuItems>
          </Transition>
        </Menu>
      </div>

      <!-- 次级操作：导出 / 置顶 / 公开 / 删除 / 评论点赞。
           小屏独立成一行，避免与标题挤占同一行导致溢出或标题被压缩。 -->
      <div class="editor__topbar-tools">
        <div class="editor__topbar-tools-inner">
          <!-- 导出笔记：下拉选择格式，触发浏览器原生「另存为」对话框（可选本地保存路径） -->
          <Menu v-if="isEdit" v-slot="{ open }" as="div" class="editor__export">
            <MenuButton
              class="editor__iconbtn"
              :class="{ 'is-active': open }"
              aria-label="导出笔记到本地"
            >
              <AppIcon name="download" :size="17" />
            </MenuButton>
            <Transition name="pop">
              <MenuItems class="export__menu">
                <p class="export__title">导出为</p>
                <MenuItem
                  v-for="f in exportFormats"
                  :key="f.value"
                  as="button"
                  class="export__item"
                  @click="exportNote(f.value)"
                >
                  {{ f.label }}
                </MenuItem>
              </MenuItems>
            </Transition>
          </Menu>
          <button
            v-if="isEdit"
            class="editor__iconbtn"
            :class="{ 'is-active': form.isPinned }"
            :aria-label="form.isPinned ? '取消置顶' : '置顶'"
            @click="togglePinLocal"
          >
            <AppIcon name="pin" :size="17" />
          </button>
          <button
            class="editor__iconbtn"
            :class="{ 'is-active': form.isPublic }"
            :aria-label="form.isPublic ? '设为私密' : '公开到笔记广场'"
            @click="togglePublicLocal"
          >
            <AppIcon name="eye" :size="17" />
          </button>
          <button v-if="isEdit" class="editor__iconbtn editor__iconbtn--danger" aria-label="删除笔记" @click="requestDelete">
            <AppIcon name="trash" :size="17" />
          </button>
          <!-- 评论 / 点赞：图标入口，点击展开悬浮框 -->
          <NoteSocialButtons v-if="isEdit && noteId !== null" :note-id="noteId" />
        </div>
      </div>

      <div class="editor__topbar-save">
        <span class="editor__state" :class="{ 'is-dirty': dirty && !saving, 'is-saved': !dirty && !saving }">
          <AppIcon v-if="!dirty && !saving" name="check" :size="13" />
          {{ saveState }}
        </span>
        <BaseButton
          variant="primary"
          size="sm"
          :loading="saving"
          :disabled="saving || (isEdit && !dirty)"
          @click="onSave"
        >
          保存
        </BaseButton>
      </div>
    </header>

    <!-- 正文：整页滚动，textarea 自适应高度，无内部滚动区域 -->
    <div v-if="currentLoading" class="editor__state-page">加载中…</div>
    <div v-else-if="isEdit && !current" class="editor__state-page">
      <p>{{ error || '笔记不存在' }}</p>
      <BaseButton variant="ghost" size="sm" @click="router.push('/notes')">返回列表</BaseButton>
    </div>

    <template v-else>
      <!-- 中间可滚动编辑区（grid 第二行，minmax(0,1fr) 保证它永远被约束、内部滚动）：标题 + 元信息 + 正文 -->
      <article class="editor__main">
        <!-- 标题用 textarea + 自适应高度：长标题在窄屏能换行完整显示，不会被裁切 -->
        <textarea
          ref="titleEl"
          v-model="form.title"
          class="editor__title"
          rows="1"
          placeholder="无标题"
          autocomplete="off"
          @input="resizeTitle"
        />
        <div class="editor__meta">
          <span v-if="current" class="editor__meta-time">更新于 {{ formatDate(current.updatedAt) }}</span>
          <div class="editor__meta-tags">
            <BaseTag v-for="t in current?.tags ?? []" :key="t.id" :label="t.name" :color="t.color" size="sm" />
          </div>
        </div>
        <div class="editor__tools">
          <EditorToolbar
            :previewing="showPreview"
            :format="form.format"
            @command="applyCommand"
            @change-format="onFormatChange"
          />
        </div>
        <textarea
          v-show="!showPreview"
          ref="contentEl"
          v-model="form.content"
          class="editor__content"
          placeholder="正文"
          @scroll="onAreaScroll"
        />
        <!-- 预览：Markdown 渲染结果（已转义，防注入）；仅 Markdown 格式可进入 -->
        <div
          v-if="showPreview && form.format === 'markdown'"
          class="editor__preview"
          v-html="previewHtml"
          @scroll="onAreaScroll"
        />
        <p v-if="error" class="editor__error">{{ error }}</p>
      </article>

      <!-- 底部固定栏：标签编辑（grid 第三行，固定置底，不随内容滚动） -->
      <footer class="editor__footer">
        <div class="editor__tags-edit">
          <span class="editor__tags-label">标签</span>
          <TagSelect :tags="tags" v-model="form.tagIds" :create-tag="handleCreateTag" />
        </div>
      </footer>
    </template>

    <!-- 删除确认弹窗 -->
    <ConfirmDialog
      :open="deleteOpen"
      title="删除笔记"
      message="确定要删除这篇笔记吗？删除后不可恢复。"
      confirm-text="删除"
      danger
      @confirm="onDelete"
      @cancel="deleteOpen = false"
    />

    <!-- 未保存离场提醒：切换笔记 / 离开编辑器时若有未保存修改 -->
    <ConfirmDialog
      :open="unsavedOpen"
      title="有未保存的修改"
      message="当前笔记存在未保存的更改，离开后将丢失这些修改。"
      confirm-text="保存并离开"
      cancel-text="取消"
      third-text="不保存离开"
      @confirm="saveAndLeave"
      @third="discardUnsaved"
      @cancel="cancelUnsaved"
    />
  </div>
</template>

<style scoped>
.editor {
  position: relative; /* 作为 header / footer / 滚动区的定位与层级上下文 */
  /* 三段式：顶栏固定 + 中间可滚动 + 底栏固定。
     minmax(0, 1fr) 是关键 —— 中间行永远被精确约束，不会随内容撑高，
     内部 content 超出时由 .editor__main 自行滚动（滚轮/触控板/方向键均可）。 */
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  /* 单列显式约束为 minmax(0, 1fr)：否则该列会按子项 max-content 定宽，
     顶栏操作区一旦较宽就会把整页撑到超过视口，导致标题/正文被裁切。 */
  grid-template-columns: minmax(0, 1fr);
  height: 100vh;
  height: 100dvh;
  min-height: 0;
}

/* 顶栏：固定置顶，层级最高，不随编辑区滚动（grid 第一行，背景不透明）
   三段式 grid：左侧切换区可压缩、中间操作区自适应、右侧保存区固定。
   grid-template-columns 用 minmax(0,1fr) 保证左段能被压缩，
   否则操作区的固定宽度会把整行撑破、连带正文一起溢出视口。 */
.editor__topbar {
  z-index: 20;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-6);
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-default);
}
.editor__topbar-left {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0; /* 标题过长时收缩省略，而不是撑宽整行 */
}
/* 次级操作区：桌面端与保存区同行，小屏换到第二行 */
.editor__topbar-tools {
  min-width: 0;
}
.editor__topbar-tools-inner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}
/* 保存区：保存状态 + 保存按钮 */
.editor__topbar-save {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}
.editor__iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-standard);
}
.editor__iconbtn:hover {
  background: var(--bg-secondary);
  color: var(--text-primary);
}
.editor__iconbtn.is-active {
  color: var(--accent-primary);
}
.editor__iconbtn--danger:hover {
  color: var(--danger);
}
/* 导出：相对定位容器 + 下拉菜单（玻璃浮层，Headless UI Menu 自带点击外部关闭） */
.editor__export {
  position: relative;
}
.export__menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 75;
  width: 200px;
  padding: 6px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow-floating);
}
.export__title {
  margin: 0 0 4px;
  padding: 4px 10px 6px;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}
.export__item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-standard);
}
.export__item:hover {
  background: var(--bg-card);
  color: var(--text-primary);
}
.editor__divider {
  width: 1px;
  height: 20px;
  background: var(--border-default);
}

/* 保存状态：未保存（主色）/ 保存中（次级）/ 已保存（对勾） */
.editor__state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}
.editor__state.is-dirty {
  color: var(--accent-primary);
}
.editor__state.is-saved {
  color: var(--success, #4cae8f);
}

/* 笔记切换下拉 */
.switcher {
  position: relative;
  min-width: 0;
}
.switcher__trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 320px;
  padding: 6px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--duration-fast) var(--ease-standard);
}
.switcher__trigger:hover {
  background: var(--bg-secondary);
}
.switcher__title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.switcher__chevron {
  color: var(--text-muted);
  transition: transform var(--duration-fast) var(--ease-standard);
}
.switcher__chevron.is-open {
  transform: rotate(180deg);
}
.switcher__menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 75;
  width: 280px;
  max-height: 360px;
  overflow-y: auto;
  padding: 6px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-card);
  box-shadow: var(--shadow-floating);
}
.switcher__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.switcher__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: all var(--duration-fast) var(--ease-standard);
}
.switcher__item:hover {
  background: var(--bg-secondary);
  color: var(--text-primary);
}
.switcher__item.is-active {
  background: color-mix(in srgb, var(--accent-primary) 12%, transparent);
  color: var(--accent-primary);
}
.switcher__item--create {
  color: var(--accent-primary);
  margin-bottom: 4px;
  border-bottom: 1px solid var(--border-default);
  border-radius: 0;
  padding-bottom: 10px;
}
.switcher__item-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.switcher__pin {
  flex-shrink: 0;
}
.switcher__empty {
  padding: 10px;
  font-size: 13px;
  color: var(--text-muted);
}

/* 中间可滚动编辑区：grid 第二行（minmax(0,1fr)），标题 + 元信息 + 正文均可滚动浏览 */
.editor__main {
  position: relative;
  z-index: 1;
  width: 100%;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: var(--space-8) clamp(16px, 6vw, 64px) var(--space-10);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
/* 底部固定栏：标签编辑，固定置底（grid 第三行），层级高于滚动区，不随内容滚动 */
.editor__footer {
  position: relative;
  z-index: 10;
  border-top: 1px solid var(--border-default);
  background: var(--bg-card);
  box-shadow: 0 -4px 12px color-mix(in srgb, var(--bg-primary) 40%, transparent);
  padding: var(--space-3) clamp(16px, 6vw, 64px);
}
.editor__title {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-family: inherit;
  font-size: clamp(26px, 4vw, 40px);
  font-weight: 700;
  line-height: 1.3;
  caret-color: var(--accent-primary);
  /* 自适应高度：随内容换行增高，不出现内部滚动条 */
  resize: none;
  overflow: hidden;
}
.editor__title::placeholder {
  color: var(--text-muted);
  opacity: 0.5;
}
.editor__meta {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}
.editor__meta-time {
  font-size: 12px;
  color: var(--text-muted);
}
.editor__meta-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
/* 工具栏：随内容一起滚动，移动端可横向滑动 */
.editor__tools {
  flex-shrink: 0;
}
/* 预览排版：与正文一致的阅读节奏 */
.editor__preview {
  width: 100%;
  flex: 1 1 auto;
  min-height: 160px;
  overflow-y: auto;
  overscroll-behavior: contain;
  font-size: 15px;
  line-height: 1.9;
  color: var(--text-primary);
  word-break: break-word;
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
.editor__preview :deep(h1) {
  font-size: 1.6em;
  font-weight: 700;
  margin: 0.8em 0 0.4em;
}
.editor__preview :deep(h2) {
  font-size: 1.35em;
  font-weight: 700;
  margin: 0.8em 0 0.4em;
}
.editor__preview :deep(h3),
.editor__preview :deep(h4) {
  font-size: 1.15em;
  font-weight: 600;
  margin: 0.7em 0 0.3em;
}
.editor__preview :deep(p) {
  margin: 0 0 0.6em;
}
.editor__preview :deep(ul),
.editor__preview :deep(ol) {
  margin: 0 0 0.6em;
  padding-left: 1.6em;
}
.editor__preview :deep(blockquote) {
  margin: 0 0 0.6em;
  padding: 2px 0 2px 14px;
  border-left: 3px solid var(--accent-primary);
  color: var(--text-secondary);
}
.editor__preview :deep(code) {
  padding: 2px 6px;
  border-radius: var(--radius-sm);
  background: var(--bg-secondary);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.9em;
}
.editor__preview :deep(pre) {
  margin: 0 0 0.6em;
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  overflow-x: auto;
}
.editor__preview :deep(pre code) {
  padding: 0;
  background: transparent;
}
.editor__preview :deep(a) {
  color: var(--accent-primary);
}
.editor__preview :deep(hr) {
  margin: 1em 0;
  border: none;
  border-top: 1px solid var(--border-default);
}
.editor__preview :deep(img) {
  max-width: 100%;
  border-radius: var(--radius-md);
}
/* 自适应高度：无固定高度、禁用 resize，由 JS 按 scrollHeight 撑开，中间区可滚动 */
.editor__content {
  width: 100%;
  /* 固定占据可用高度，内容超长时内部滚动，而非撑高撑出外层滚动条 */
  flex: 1 1 auto;
  min-height: 160px;
  overflow-y: auto;
  overscroll-behavior: contain;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 15px;
  line-height: 1.9;
  font-family: inherit;
  caret-color: var(--accent-primary);
  /* 细滚动条：默认透明（自动隐藏），仅悬停或滚动时显色出现 */
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
.editor__content:hover,
.editor__content.is-scrolling,
.editor__preview:hover,
.editor__preview.is-scrolling {
  scrollbar-color: var(--text-muted) transparent;
}
.editor__content::-webkit-scrollbar,
.editor__preview::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.editor__content::-webkit-scrollbar-track,
.editor__preview::-webkit-scrollbar-track {
  background: transparent;
}
.editor__content::-webkit-scrollbar-thumb,
.editor__preview::-webkit-scrollbar-thumb {
  background: transparent;
  border-radius: 4px;
  transition: background-color var(--duration-fast) var(--ease-standard);
}
.editor__content:hover::-webkit-scrollbar-thumb,
.editor__content.is-scrolling::-webkit-scrollbar-thumb,
.editor__preview:hover::-webkit-scrollbar-thumb,
.editor__preview.is-scrolling::-webkit-scrollbar-thumb {
  background: var(--text-muted);
}
.editor__content::placeholder {
  color: var(--text-muted);
  opacity: 0.5;
}
.editor__tags-edit {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  flex-wrap: wrap; /* 窄屏时标签整体可换行，避免溢出 */
  width: 100%;
}
.editor__tags-edit :deep(.tag-select) {
  flex-wrap: wrap; /* 标签多时在底栏内换行 */
}
.editor__tags-label {
  font-size: 13px;
  color: var(--text-secondary);
  padding-top: 5px;
  flex-shrink: 0;
}
.editor__error {
  font-size: 13px;
  color: var(--danger);
}
.editor__state-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-10) 0;
  color: var(--text-muted);
  font-size: 14px;
}

/* 下拉弹出动画 */
.pop-enter-active,
.pop-leave-active {
  transition: opacity var(--duration-fast) var(--ease-standard), transform var(--duration-fast) var(--ease-standard);
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* 中小屏适配（≤640px）：顶栏两行、单行紧凑，去除多余上下空间 */
@media (max-width: 640px) {
  /* 全局浮动汉堡按钮在编辑页已隐藏，菜单入口在顶栏内，无需再避让 */
  .editor__topbar {
    /* 两行布局：第一行「返回 + 标题切换」，第二行「操作区 + 保存」。
       操作按钮数量多，独占一行后可横向滑动，不再挤占标题宽度。 */
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'left save'
      'tools tools';
    row-gap: 6px;
    padding: 6px 10px;
  }
  .editor__topbar-left {
    grid-area: left;
    gap: 2px;
  }
  .editor__topbar-tools {
    grid-area: tools;
    min-width: 0;
    /* 操作区可横向滑动：按钮多时滑动查看，不撑破页面宽度 */
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .editor__topbar-tools::-webkit-scrollbar {
    display: none;
  }
  .editor__topbar-tools-inner {
    width: max-content;
    min-width: 100%;
    justify-content: flex-end;
    gap: var(--space-1);
    padding-bottom: 1px;
  }
  .editor__topbar-save {
    grid-area: save;
    gap: var(--space-1);
  }
  .editor__iconbtn {
    width: 36px;
    height: 36px;
  }
  .editor__state {
    display: none; /* 窄屏隐藏状态文字，由保存按钮 loading 表达 */
  }
  .switcher {
    flex: 1;
    min-width: 0;
  }
  .switcher__trigger {
    max-width: none;
    width: 100%;
    padding: 6px 8px;
  }
  .editor__main {
    padding: 12px 14px 20px;
  }
  .editor__title {
    font-size: 24px; /* 小屏固定标题字号，避免 clamp 过大 */
  }
  .editor__content,
  .editor__preview {
    font-size: 16px; /* ≥16px 防止 iOS 聚焦自动放大 */
  }
  .editor__footer {
    padding: 8px 12px;
    padding-bottom: calc(8px + env(safe-area-inset-bottom, 0px));
  }
  .editor__tags-label {
    padding-top: 4px;
  }
  .switcher__menu {
    width: min(280px, 76vw);
  }
}

/* 超窄屏（≤360px）：顶栏操作区按钮进一步收紧，避免一行放不下 */
@media (max-width: 360px) {
  .editor__iconbtn {
    width: 32px;
    height: 32px;
  }
  .editor__main {
    padding: 10px 12px 18px;
  }
  .editor__title {
    font-size: 21px;
  }
}

/* 平板适配（641–1024px）：收紧上下留白 */
@media (min-width: 641px) and (max-width: 1024px) {
  .editor__topbar {
    padding: 8px 16px;
  }
  .editor__main {
    padding: 20px 24px 28px;
  }
  .editor__footer {
    padding: 8px 16px;
  }
}
</style>
