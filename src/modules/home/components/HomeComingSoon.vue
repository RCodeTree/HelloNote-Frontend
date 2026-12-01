<script setup lang="ts">
import AppIcon from '@/components/common/AppIcon.vue'
</script>

<template>
  <!--
    尚未上线能力的展示位：
    用「即将到来」的措辞向用户传达期待，而不是解释版本边界。
    虚线边框与右侧「敬请期待」徽标共同表明这是规划中的能力，
    与已可用的功能面板在视觉上区分开。
  -->
  <section class="coming-soon glass-panel" aria-labelledby="home-coming-soon-title">
    <div class="coming-soon__icon" aria-hidden="true">
      <AppIcon name="sparkles" :size="22" />
    </div>

    <div class="coming-soon__copy">
      <p class="coming-soon__label">COMING SOON</p>
      <h2 id="home-coming-soon-title" class="coming-soon__title">AI 整理能力，正在路上</h2>
      <p class="coming-soon__desc">
        摘要提炼、智能标签与语义搜索正在持续打磨中。等它上线，你的笔记会被自动读懂、自动归类，也更容易被重新找回。
      </p>
    </div>

    <span class="coming-soon__badge">敬请期待</span>
  </section>
</template>

<style scoped>
.coming-soon {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-5) var(--space-6);
  border-radius: var(--radius-xl);
  /* 虚线：与已可用功能的实线面板区分，暗示「规划中」 */
  border: 1px dashed var(--border-default);
  background: var(--glass-bg);
  box-shadow: var(--shadow-card);
}

.coming-soon__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
  color: var(--accent-primary);
}

.coming-soon__copy {
  flex: 1;
  min-width: 0;
}

.coming-soon__label {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--accent-primary);
}

.coming-soon__title {
  margin-top: 4px;
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
}

.coming-soon__desc {
  margin-top: 6px;
  max-width: 680px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
}

.coming-soon__badge {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: var(--radius-full);
  border: 1px solid color-mix(in srgb, var(--accent-primary) 40%, transparent);
  background: color-mix(in srgb, var(--accent-primary) 12%, transparent);
  font-size: 12px;
  color: var(--accent-primary);
  white-space: nowrap;
}

@media (max-width: 640px) {
  .coming-soon {
    /* 窄屏改为两列网格：图标 + 文案，徽标独占下一行，避免文案被挤窄 */
    display: grid;
    grid-template-columns: 42px minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-5);
  }

  .coming-soon__icon {
    grid-column: 1;
    grid-row: 1;
  }

  .coming-soon__copy {
    grid-column: 2;
    grid-row: 1;
  }

  .coming-soon__badge {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-self: start;
  }
}
</style>
