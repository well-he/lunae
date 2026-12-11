<script setup lang="ts">
import { useUiStore } from '@/stores/useUiStore'
import { useFrameTarget } from '@/composables/useFrameTarget'

const ui = useUiStore()
const frameTarget = useFrameTarget()
</script>

<template>
  <Teleport v-if="frameTarget" :to="frameTarget">
    <div class="toast-host" role="status" aria-live="polite">
      <TransitionGroup name="toast">
        <div
          v-for="item in ui.toasts"
          :key="item.id"
          class="toast"
          :class="[`toast--${item.tone}`, { 'toast--tall': item.message.length > 26 }]"
        >
          {{ item.message }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-host {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(84px + env(safe-area-inset-bottom));
  z-index: 80;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 0 24px;
  pointer-events: none;
}

.toast {
  max-width: 320px;
  padding: 10px 16px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--text) 88%, transparent);
  color: var(--bg);
  font-size: 0.875rem;
  line-height: 1.45;
  text-align: center;
  box-shadow: var(--shadow-float);
  backdrop-filter: blur(8px);
}

.toast--tall {
  text-align: left;
}

.toast--success {
  background: var(--ok);
  color: #fff;
}

.toast--error {
  background: var(--danger);
  color: #fff;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.22s var(--ease-soft),
    transform 0.22s var(--ease-soft);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
}
</style>
