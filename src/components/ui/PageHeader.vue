<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    title: string
    eyebrow?: string
    fallback?: string
    back?: boolean
  }>(),
  { fallback: '/', back: true },
)

const router = useRouter()

function goBack(): void {
  const state = window.history.state as { back?: string } | null
  if (state?.back) router.back()
  else router.replace(props.fallback)
}
</script>

<template>
  <header class="page-header">
    <button v-if="back" class="icon-btn" type="button" aria-label="返回" @click="goBack">
      <AppIcon name="arrow-left" :size="19" />
    </button>
    <div class="grow">
      <p v-if="eyebrow" class="eyebrow page-header__eyebrow">{{ eyebrow }}</p>
      <h2 class="page-header__title">{{ title }}</h2>
    </div>
    <slot name="right" />
  </header>
</template>

<style scoped>
.page-header {
  position: sticky;
  top: 0;
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: calc(-26px - env(safe-area-inset-top)) -20px 0;
  padding: calc(14px + env(safe-area-inset-top)) 20px 10px;
  background: color-mix(in srgb, var(--bg) 84%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
}

.page-header__eyebrow {
  margin-bottom: 1px;
}

.page-header__title {
  font-size: 1.125rem;
  line-height: 1.35;
}
</style>
