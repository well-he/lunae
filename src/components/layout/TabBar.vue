<script setup lang="ts">
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'

const route = useRoute()

const items = [
  { to: '/', label: '首页', icon: 'home', tab: 'home' },
  { to: '/calendar', label: '日历', icon: 'calendar', tab: 'calendar' },
  { to: '/record', label: '记录', icon: 'plus', tab: 'record' },
  { to: '/stats', label: '统计', icon: 'chart', tab: 'stats' },
  { to: '/me', label: '我的', icon: 'user', tab: 'me' },
] as const

function isActive(tab: string): boolean {
  if (tab === 'home') return route.path === '/'
  if (tab === 'record') return route.path.startsWith('/record')
  return route.path.startsWith(`/${tab}`)
}
</script>

<template>
  <nav class="tabbar" aria-label="主导航">
    <RouterLink
      v-for="item in items"
      :key="item.tab"
      :to="item.to"
      class="tab"
      :class="{ 'tab--on': isActive(item.tab) }"
      :aria-current="isActive(item.tab) ? 'page' : undefined"
    >
      <span class="tab__icon">
        <AppIcon :name="item.icon" :size="22" :stroke-width="isActive(item.tab) ? 2 : 1.8" />
      </span>
      <span class="tab__label">{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  position: relative;
  z-index: 30;
  display: flex;
  flex: none;
  background: color-mix(in srgb, var(--card) 92%, transparent);
  border-top: 1px solid var(--line);
  padding-bottom: env(safe-area-inset-bottom);
  backdrop-filter: blur(14px);
}

.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 64px;
  padding: 8px 2px 6px;
  font-size: 0.6875rem;
  color: var(--text-2);
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.18s var(--ease-soft);
}

.tab__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 26px;
  border-radius: 999px;
  transition:
    background 0.22s var(--ease-soft),
    transform 0.22s var(--ease-bounce);
}

.tab__label {
  letter-spacing: 0.02em;
}

.tab--on {
  color: var(--rose-strong);
  font-weight: 700;
}

.tab--on .tab__icon {
  background: var(--rose-soft);
  transform: translateY(-1px);
}

.tab--on .tab__label {
  font-weight: 700;
}

.tab:active .tab__icon {
  transform: scale(0.94);
}
</style>
