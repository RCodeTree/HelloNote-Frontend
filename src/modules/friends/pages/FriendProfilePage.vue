<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import AppIcon from '@/components/common/AppIcon.vue'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseInput from '@/components/common/BaseInput.vue'
import BaseSelect from '@/components/common/BaseSelect.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import UserAvatar from '@/components/common/UserAvatar.vue'
import EmptyState from '@/components/feedback/EmptyState.vue'
import { useToast } from '@/composables/useToast'
import { useFriendsStore } from '../stores/friends.store'
import { getPresence } from '../utils/presence'
import { fetchUserPublicNotes } from '@/modules/notes/api/notes.api'
import PublicNoteCard from '@/modules/notes/components/PublicNoteCard.vue'
import type { PublicNote } from '@/modules/notes/types/notes.types'
import type { FriendCloseness, FriendPrivacy } from '../types/friends.types'

const route = useRoute()
const router = useRouter()
const store = useFriendsStore()
const toast = useToast()
const { friends, loading, error } = storeToRefs(store)

const userId = computed(() => {
  const raw = route.params.userId
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(value) ? value : 0
})
const friend = computed(() => friends.value.find((f) => f.userId === userId.value) ?? null)

const note = ref('')
const relationType = ref('')
const privacy = ref<FriendPrivacy>('all')
const closeness = ref<FriendCloseness>('acquaintance')
const saving = ref(false)
const deleteOpen = ref(false)
const publicNotes = ref<PublicNote[]>([])
const publicNotesLoading = ref(false)
const now = ref(Date.now())
let presenceTimer: number | undefined

const privacyLabel: Record<FriendPrivacy, string> = {
  all: '公开',
  friends: '仅好友',
  hidden: '隐藏',
}
const closenessLabel: Record<FriendCloseness, string> = {
  acquaintance: '认识',
  friend: '好友',
  close: '亲密',
  intimate: '至交',
}
const privacyOptions = (Object.keys(privacyLabel) as FriendPrivacy[]).map((value) => ({
  value,
  label: privacyLabel[value],
}))
const closenessOptions = (Object.keys(closenessLabel) as FriendCloseness[]).map((value) => ({
  value,
  label: closenessLabel[value],
}))

// 好友切换或首次加载时，用 store 数据初始化表单
watch(
  () => friend.value?.id ?? null,
  () => {
    const f = friend.value
    if (!f) return
    note.value = f.note
    relationType.value = f.relationType
    privacy.value = f.privacy
    closeness.value = f.closeness
    void loadPublicNotes(f.userId)
  },
  { immediate: true },
)

async function loadPublicNotes(uid: number): Promise<void> {
  publicNotesLoading.value = true
  try {
    publicNotes.value = await fetchUserPublicNotes(uid, 30)
  } catch {
    publicNotes.value = []
  } finally {
    publicNotesLoading.value = false
  }
}

onMounted(async () => {
  if (!friends.value.length || !friend.value) await store.init()
  if (friend.value) void loadPublicNotes(friend.value.userId)
  presenceTimer = window.setInterval(() => { now.value = Date.now() }, 30000)
})
onBeforeUnmount(() => {
  if (presenceTimer !== undefined) window.clearInterval(presenceTimer)
})

async function save(): Promise<void> {
  const f = friend.value
  if (!f || saving.value) return
  saving.value = true
  const ok = await store.updateSettings(f.id, {
    note: note.value.trim(),
    relationType: relationType.value.trim(),
    privacy: privacy.value,
    closeness: closeness.value,
  })
  saving.value = false
  if (!ok) {
    toast.error(error.value || '保存失败')
    return
  }
  note.value = note.value.trim()
  relationType.value = relationType.value.trim()
  toast.success('已保存')
}

function openChat(): void {
  const f = friend.value
  if (f) void router.push(`/chats/${f.userId}`)
}

function openSquare(): void {
  void router.push('/notes/square')
}

async function onDelete(): Promise<void> {
  const f = friend.value
  if (!f) return
  deleteOpen.value = false
  const ok = await store.remove(f.id)
  if (!ok) {
    toast.error(error.value || '删除失败')
    return
  }
  toast.success('已删除')
  // 笔友已删除，统一回笔友列表；用 replace 避免返回键回到已删对象的页面
  await router.replace('/friends')
}
</script>

<template>
  <div class="profile-page">
    <div v-if="loading && !friend" class="profile-page__loading">加载中…</div>
    <EmptyState v-else-if="!friend" title="未找到笔友" />
    <template v-else>
      <header class="profile-page__head">
        <button type="button" class="profile-page__back" aria-label="返回" @click="router.back()">
          <AppIcon name="chevron-left" :size="18" />
        </button>
      </header>

      <div class="profile-layout">
        <!-- 左列：笔友编辑各卡片 -->
        <div class="profile-layout__left">
          <section class="profile-hero">
            <UserAvatar
              :name="friend.note || friend.displayName"
              :url="friend.avatarUrl"
              :size="72"
              :presence="getPresence(friend.lastActiveAt, now)"
            />
            <h1 class="profile-hero__name">{{ friend.note || friend.displayName }}</h1>
            <span v-if="friend.note && friend.note !== friend.displayName" class="profile-hero__origin">
              昵称：{{ friend.displayName }}
            </span>
            <span class="profile-hero__username">@{{ friend.username }}</span>
            <p v-if="friend.bio" class="profile-hero__bio">{{ friend.bio }}</p>
          </section>

          <section class="profile-form">
            <h2 class="profile-card__title">笔友设置</h2>
            <BaseInput v-model="note" label="备注" placeholder="备注" />
            <BaseInput v-model="relationType" label="关系类别" placeholder="如：笔友" />
            <BaseSelect v-model="privacy" :options="privacyOptions" label="隐私" />
            <BaseSelect v-model="closeness" :options="closenessOptions" label="亲密程度" />
            <div class="profile-form__actions">
              <BaseButton variant="primary" :loading="saving" @click="save">保存</BaseButton>
            </div>
          </section>

          <section class="profile-ops">
            <BaseButton variant="secondary" block @click="openChat">
              <AppIcon name="message" :size="16" />
              <span>发消息</span>
            </BaseButton>
            <BaseButton variant="ghost" block @click="deleteOpen = true">
              <AppIcon name="trash" :size="16" />
              <span>删除笔友</span>
            </BaseButton>
          </section>
        </div>

        <!-- 右列：公开笔记（与笔记广场同款卡片，点击查看/评论） -->
        <div class="profile-layout__right">
          <section class="profile-notes">
            <div class="profile-notes__head">
              <h2 class="profile-notes__title">TA 的公开笔记</h2>
              <button type="button" class="profile-notes__square" @click="openSquare">
                <span>笔记广场</span>
                <AppIcon name="chevron-right" :size="14" />
              </button>
            </div>
            <div v-if="publicNotesLoading" class="profile-notes__loading">加载中…</div>
            <p v-else-if="!publicNotes.length" class="profile-notes__empty">TA 还没有公开笔记</p>
            <div v-else class="profile-notes__grid">
              <PublicNoteCard
                v-for="n in publicNotes"
                :key="n.id"
                :note="n"
                :show-author="false"
              />
            </div>
          </section>
        </div>
      </div>
    </template>

    <ConfirmDialog :open="deleteOpen" title="删除笔友"
      message="删除后将移除这段笔友关系，并清除双方的标签与备注；聊天记录仅保留最近一周。" confirm-text="删除" danger
      @confirm="onDelete" @cancel="deleteOpen = false" />
  </div>
</template>

<style scoped>
.profile-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  width: 100%;
  min-width: 0;
}
.profile-layout {
  display: grid;
  grid-template-columns: minmax(320px, 400px) minmax(0, 1fr);
  gap: var(--space-5);
  align-items: start;
  width: 100%;
  min-width: 0;
}
.profile-layout__left,
.profile-layout__right {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}
.profile-card__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
}
.profile-notes {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-5);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-card);
}
.profile-notes__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-1);
}
.profile-notes__title {
  margin: 0;
  font-size: 16px;
  color: var(--text-primary);
}
.profile-notes__square {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 6px 10px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  color: var(--text-secondary);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color var(--duration-fast) var(--ease-standard),
    border-color var(--duration-fast) var(--ease-standard);
}
.profile-notes__square:hover {
  color: var(--accent-primary);
  border-color: var(--accent-primary);
}
.profile-notes__loading,
.profile-notes__empty {
  padding: var(--space-4) 0;
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}
.profile-notes__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-3);
}

.profile-page__head {
  display: flex;
  align-items: center;
}

.profile-page__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-standard), background var(--duration-fast) var(--ease-standard);
}

.profile-page__back:hover {
  color: var(--accent-primary);
  background: var(--bg-secondary);
}

.profile-page__loading {
  padding: var(--space-8) 0;
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}

.profile-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-6) var(--space-4);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-card);
  text-align: center;
}

.profile-hero__name {
  margin: var(--space-2) 0 0;
  font-family: var(--font-display);
  font-size: clamp(18px, 5vw, 20px);
  font-weight: 600;
  color: var(--text-primary);
}

.profile-hero__origin {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
}

.profile-hero__username {
  font-size: 13px;
  color: var(--text-muted);
}

.profile-hero__bio {
  margin: var(--space-1) 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: break-word;
}

.profile-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  box-shadow: var(--shadow-card);
}

.profile-form__actions {
  display: flex;
  justify-content: flex-end;
}

.profile-ops {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

@media (max-width: 1180px) {
  .profile-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 640px) {
  .profile-form,
  .profile-notes {
    padding: var(--space-4);
  }
  .profile-notes__grid {
    grid-template-columns: 1fr;
  }
}
</style>
