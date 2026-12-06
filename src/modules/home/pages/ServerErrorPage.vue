<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseButton from '@/components/common/BaseButton.vue'
import ErrorState from '@/components/feedback/ErrorState.vue'

const route = useRoute()
const router = useRouter()

const from = computed(() => {
  const raw = route.query.from
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return ''
  if (raw === '/500' || raw.startsWith('/500?')) return ''
  return raw
})

const status = computed(() => {
  const raw = Number(route.query.status)
  return Number.isInteger(raw) && raw >= 500 && raw <= 599 ? raw : 0
})

const hint = computed(() => {
  if (status.value) return `服务器返回 ${status.value}。稍等片刻再试通常就好了。`
  return '连接中断或请求超时也会出现这个页面，请检查网络后重试。'
})

function retry(): void {
  if (from.value) {
    void router.replace(from.value)
    return
  }
  window.location.reload()
}
</script>

<template>
  <ErrorState
    code="500"
    title="服务暂时开小差"
    description="这次请求没能完成，不是你的操作有问题。"
    :hint="hint"
    icon="server"
    tone="danger"
  >
    <template #actions>
      <BaseButton variant="primary" @click="retry">重新加载</BaseButton>
      <RouterLink to="/">
        <BaseButton variant="secondary">回到首页</BaseButton>
      </RouterLink>
    </template>
  </ErrorState>
</template>
