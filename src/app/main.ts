import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useThemeStore } from '@/stores/theme.store'
import { tooltipDirective } from '@/directives/tooltip'
import '@/assets/styles/index.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// 平台统一悬停提示：取代浏览器原生 title 小框（v-tip="'文案'"）
app.directive('tip', tooltipDirective)

// 同步主题状态到 Pinia。
// 首屏 data-theme 已由 index.html 内联脚本在绘制前设置，这里仅用于保持 Pinia 状态一致，避免闪屏。
// 认证恢复由 auth.initialize() 统一处理：路由守卫与 App 开屏共用同一初始化流程。
useThemeStore().initTheme()

app.mount('#app')
