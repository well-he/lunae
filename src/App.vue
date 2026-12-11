<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import TabBar from '@/components/layout/TabBar.vue'
import ToastHost from '@/components/ui/ToastHost.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useAppearance } from '@/composables/useAppearance'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { applyUpdate, setupServiceWorker } from '@/pwa/registerSW'
import { isCryptoAvailable } from '@/data/crypto'

const route = useRoute()
const store = useCycleStore()
const ui = useUiStore()
useAppearance()

const scrollEl = ref<HTMLElement | null>(null)
const updateReady = ref(false)
const storageBlocked = computed(() => !isCryptoAvailable() || Boolean(store.storageError))
const showTabs = computed(() => route.meta.hideTabs !== true)

let clockTimer: number | undefined
let mql: MediaQueryList | null = null

function syncSystemDark(): void {
  ui.setSystemDark(window.matchMedia('(prefers-color-scheme: dark)').matches)
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'visible') store.refreshToday()
}

function reload(): void {
  window.location.reload()
}

onMounted(() => {
  ui.restoreInstallBanner()
  mql = window.matchMedia('(prefers-color-scheme: dark)')
  syncSystemDark()
  mql.addEventListener?.('change', syncSystemDark)
  document.addEventListener('visibilitychange', onVisibilityChange)
  clockTimer = window.setInterval(() => store.refreshToday(), 60_000)

  setupServiceWorker({
    onNeedRefresh: () => {
      updateReady.value = true
    },
    onOfflineReady: () => {
      ui.toast('已缓存完成，可以离线使用啦', 'success')
    },
  })
})

onBeforeUnmount(() => {
  if (clockTimer) window.clearInterval(clockTimer)
  mql?.removeEventListener?.('change', syncSystemDark)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

watch(
  () => route.fullPath,
  async () => {
    await nextTick()
    scrollEl.value?.scrollTo({ top: 0, behavior: 'auto' })
  },
)
</script>

<template>
  <div class="app-viewport">
    <div id="app-frame" class="app-frame">
      <div class="app-decor" aria-hidden="true" />

      <main ref="scrollEl" class="app-scroll" id="main-content">
        <RouterView v-slot="{ Component, route: current }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="current.path" />
          </Transition>
        </RouterView>
      </main>

      <TabBar v-if="showTabs" />
      <ToastHost />

      <Transition name="fade">
        <div v-if="updateReady" class="pwa-banner" role="status">
          <span class="grow">有新版本可用，刷新后体验更好</span>
          <button class="btn btn--xs" type="button" @click="applyUpdate">立即更新</button>
        </div>
      </Transition>

      <div v-if="storageBlocked" class="fatal" role="alert">
        <div class="fatal__card">
          <div class="fatal__icon"><AppIcon name="lock" :size="24" /></div>
          <h2>本地加密存储不可用</h2>
          <p class="muted">{{ store.storageError || '当前浏览器无法使用 Web Crypto。' }}</p>
          <p class="muted">
            Lunae 使用 AES-256 在本地加密保存经期数据，需要 HTTPS 或 localhost 环境。请换用安全地址打开，并确认浏览器未禁用站点数据。
          </p>
          <button class="btn" type="button" @click="reload">重新加载</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pwa-banner {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: calc(78px + env(safe-area-inset-bottom));
  z-index: 50;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--text);
  color: var(--bg);
  font-size: 0.8125rem;
  line-height: 1.5;
  box-shadow: var(--shadow-float);
}

.pwa-banner .btn--xs {
  background: var(--rose);
  color: #2a0d17;
  flex: none;
}

.fatal {
  position: absolute;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--bg);
}

.fatal__card {
  width: 100%;
  max-width: 340px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
  border-radius: 26px;
  background: var(--card);
  box-shadow: var(--shadow-card);
}

.fatal__icon {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.fatal h2 {
  font-size: 1.125rem;
}
</style>
