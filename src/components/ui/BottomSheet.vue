<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { useFrameTarget } from '@/composables/useFrameTarget'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    subtitle?: string
  }>(),
  { open: false },
)

const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()

const panel = ref<HTMLElement | null>(null)
const frameTarget = useFrameTarget()
let restoreFocus: HTMLElement | null = null
let scrollEl: HTMLElement | null = null

function close(): void {
  emit('update:open', false)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.stopPropagation()
    close()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      scrollEl = document.querySelector<HTMLElement>('.app-scroll')
      scrollEl?.classList.add('is-locked')
      document.addEventListener('keydown', onKeydown)
      await nextTick()
      panel.value?.focus()
    } else {
      scrollEl?.classList.remove('is-locked')
      document.removeEventListener('keydown', onKeydown)
      restoreFocus?.focus?.()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  scrollEl?.classList.remove('is-locked')
})
</script>

<template>
  <Teleport v-if="frameTarget" :to="frameTarget">
    <Transition name="sheet">
      <div v-if="open" class="sheet">
        <button class="sheet__overlay" type="button" aria-label="关闭" tabindex="-1" @click="close" />
        <section
          ref="panel"
          class="sheet__panel"
          role="dialog"
          aria-modal="true"
          :aria-label="title || '操作面板'"
          tabindex="-1"
        >
          <div class="sheet__grabber" aria-hidden="true" />
          <header class="sheet__head">
            <div class="grow">
              <h2 v-if="title">{{ title }}</h2>
              <p v-if="subtitle" class="muted sheet__sub">{{ subtitle }}</p>
            </div>
            <button class="icon-btn" type="button" aria-label="关闭" @click="close">
              <AppIcon name="close" :size="18" />
            </button>
          </header>
          <div class="sheet__body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="sheet__foot">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet {
  position: absolute;
  inset: 0;
  z-index: 70;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.sheet__overlay {
  position: absolute;
  inset: 0;
  border: 0;
  padding: 0;
  background: var(--overlay);
  backdrop-filter: blur(3px);
  cursor: default;
}

.sheet__panel {
  position: relative;
  z-index: 1;
  max-height: 88%;
  overflow-y: auto;
  padding: 8px 20px calc(18px + env(safe-area-inset-bottom));
  background: var(--bg);
  border-radius: 28px 28px 0 0;
  box-shadow: 0 -20px 50px rgba(38, 22, 31, 0.22);
  outline: none;
  overscroll-behavior: contain;
  transition: transform 0.34s var(--ease-soft);
}

.sheet__grabber {
  width: 40px;
  height: 4px;
  margin: 2px auto 10px;
  border-radius: 999px;
  background: var(--line-strong);
}

.sheet__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.sheet__head h2 {
  font-size: 1.125rem;
  line-height: 1.4;
}

.sheet__sub {
  margin-top: 4px;
}

.sheet__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 14px;
}

.sheet__foot {
  display: flex;
  gap: 10px;
  padding-top: 18px;
}

.sheet__foot :deep(.btn) {
  flex: 1;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.28s var(--ease-soft);
}

.sheet-enter-active .sheet__panel,
.sheet-leave-active .sheet__panel {
  transition: transform 0.34s var(--ease-soft);
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .sheet__panel,
.sheet-leave-to .sheet__panel {
  transform: translateY(100%);
}
</style>
