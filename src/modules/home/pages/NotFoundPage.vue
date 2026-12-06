<script setup lang="ts">
import { useRouter } from 'vue-router'
import BaseButton from '@/components/common/BaseButton.vue'
import ErrorState from '@/components/feedback/ErrorState.vue'

const router = useRouter()
</script>

<template>
  <ErrorState
    code="404"
    title="页面走丢了"
    description="你访问的页面不存在，或已被移动。"
    hint="可以回到首页继续记录，也可以返回上一页看看。"
    icon="compass"
  >
    <template #actions>
      <RouterLink to="/">
        <BaseButton variant="primary">回到首页</BaseButton>
      </RouterLink>
      <BaseButton variant="secondary" @click="router.back()">返回上一页</BaseButton>
    </template>
  </ErrorState>
</template>
