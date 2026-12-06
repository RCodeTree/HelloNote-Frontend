<script setup lang="ts">
import { useRouter } from 'vue-router'
import BaseButton from '@/components/common/BaseButton.vue'
import ErrorState from '@/components/feedback/ErrorState.vue'
import { useAuthStore } from '@/modules/auth'

const router = useRouter()
const auth = useAuthStore()

async function switchAccount(): Promise<void> {
  // 无令牌时直接回登录页，避免再次触发 401 被误判为「登录过期」。
  if (auth.isAuthenticated) await auth.logout()
  await router.replace('/login')
}
</script>

<template>
  <ErrorState
    code="403"
    title="这里暂时不对你开放"
    description="你没有访问这个页面或内容的权限，换个账号也许就可以继续。"
    hint="如果这是误判，请联系管理员开通权限。"
    icon="shield"
    tone="warning"
  >
    <template #actions>
      <RouterLink to="/">
        <BaseButton variant="primary">回到首页</BaseButton>
      </RouterLink>
      <BaseButton variant="secondary" @click="switchAccount">切换账号</BaseButton>
    </template>
  </ErrorState>
</template>
