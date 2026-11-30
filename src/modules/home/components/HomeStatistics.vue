<script setup lang="ts">
import { computed } from 'vue'
import { useDashboard } from '@/modules/dashboard/composables/useDashboard'
import { DASHBOARD_STAT_CARDS } from '@/modules/dashboard/stats.config'
import StatCard from '@/modules/dashboard/components/StatCard.vue'
import SkeletonStatCard from '@/components/feedback/SkeletonStatCard.vue'

const { stats, activity, loading, error, reload } = useDashboard()

const recentNew = computed(() => {
  if (!activity.value) return null
  return activity.value.days.slice(-7).reduce((sum, day) => sum + day.created, 0)
})

const statItems = computed(() => {
  const current = stats.value
  if (!current) return []

  const items = DASHBOARD_STAT_CARDS.map((card) => ({
    key: card.key,
    label: card.label,
    icon: card.icon,
    hint: card.hint,
    value: card.getValue(current),
  }))

  if (recentNew.value !== null) {
    items.push({
      key: 'recent',
      label: '近 7 天新增',
      value: recentNew.value,
      icon: 'trending-up',
      hint: '篇',
    })
  }

  return items
})
</script>

<template>
  <section class="home-statistics" aria-labelledby="home-statistics-title">
    <div class="home-section-heading">
      <div>
        <h2 id="home-statistics-title" class="home-section-heading__title">笔记概览</h2>
        <p class="home-section-heading__sub">来自你当前知识库的真实数据</p>
      </div>
    </div>

    <div v-if="loading && !stats" class="home-statistics__grid">
      <SkeletonStatCard v-for="i in 5" :key="i" />
    </div>

    <div v-else-if="error" class="ui-module-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="reload()">重试</button>
    </div>

    <div v-else class="home-statistics__grid">
      <StatCard
        v-for="item in statItems"
        :key="item.key"
        :label="item.label"
        :value="item.value"
        :icon="item.icon"
        :hint="item.hint"
      />
    </div>
  </section>
</template>

<style scoped>
.home-statistics {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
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

.home-section-heading__sub {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-muted);
}

.home-statistics__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
  gap: var(--space-4);
}

.home-statistics__grid :deep(.stat-card) {
  min-width: 0;
}
</style>
