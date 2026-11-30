import type { IconName } from '@/components/common/AppIcon.vue'
import type { DashboardStats } from './types/dashboard.types'

export interface StatCardDefinition {
  key: string
  label: string
  icon: IconName
  hint: string
  getValue: (stats: DashboardStats) => number
}

/** 统计卡片的单一配置源：面板、首页、个人中心共用，避免文案与图标出现差异。 */
export const DASHBOARD_STAT_CARDS: StatCardDefinition[] = [
  { key: 'notes', label: '笔记总数', icon: 'note', hint: '篇', getValue: (s) => s.totalNotes },
  { key: 'pinned', label: '置顶笔记', icon: 'pin', hint: '篇', getValue: (s) => s.pinnedNotes },
  { key: 'tags', label: '标签数量', icon: 'tag', hint: '个', getValue: (s) => s.totalTags },
  { key: 'words', label: '累计字数', icon: 'sparkles', hint: '字', getValue: (s) => s.wordsWritten },
]
