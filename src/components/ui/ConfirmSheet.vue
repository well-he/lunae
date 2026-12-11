<script setup lang="ts">
import BottomSheet from './BottomSheet.vue'

withDefaults(
  defineProps<{
    open: boolean
    title: string
    message?: string
    confirmText?: string
    cancelText?: string
    danger?: boolean
  }>(),
  {
    confirmText: '确定',
    cancelText: '取消',
    danger: false,
  },
)

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

function cancel(): void {
  emit('update:open', false)
  emit('cancel')
}

function confirm(): void {
  emit('update:open', false)
  emit('confirm')
}
</script>

<template>
  <BottomSheet :open="open" :title="title" @update:open="emit('update:open', $event)">
    <p v-if="message" class="muted">{{ message }}</p>
    <slot />
    <template #footer>
      <button class="btn btn--ghost" type="button" @click="cancel">{{ cancelText }}</button>
      <button class="btn" :class="{ 'btn--danger': danger }" type="button" @click="confirm">
        {{ confirmText }}
      </button>
    </template>
  </BottomSheet>
</template>
