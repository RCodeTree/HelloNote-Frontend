<template>
  <div class="blank-layout">
    <slot />
  </div>
</template>

<style scoped>
/* 说明：不用 align-items: center——内容高于视口（如注册表单、矮屏）时
   顶部会被裁掉且无法滚动。改用 margin: auto 居中，溢出时可正常滚动。
   登录页自身已按 --gutter 留出安全边距，这里不再叠加内边距，
   否则 100dvh + padding 会让页面永远多出一条滚动条。 */
.blank-layout {
  min-height: 100dvh;
  display: flex;
  justify-content: center;
  overflow-y: auto;
}
.blank-layout > :deep(*) {
  margin: auto;
  width: 100%;
}
</style>
