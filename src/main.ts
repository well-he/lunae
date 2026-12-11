import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './styles/main.css'

// 首屏在设置加载前先套用缓存主题，避免闪白
try {
  const cachedTheme = localStorage.getItem('lunae-theme')
  if (cachedTheme) document.documentElement.dataset.theme = cachedTheme
  const cachedScale = localStorage.getItem('lunae-font-scale')
  if (cachedScale) document.documentElement.style.setProperty('--font-scale', cachedScale)
} catch {
  /* 忽略隐私模式下的存储异常 */
}

async function bootstrap(): Promise<void> {
  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  await router.isReady()
  app.mount('#app')
}

void bootstrap()
