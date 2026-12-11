<script setup lang="ts">
defineProps<{
  modelValue: boolean
  label: string
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    class="toggle"
    :class="{ 'toggle--on': modelValue }"
    :aria-checked="modelValue"
    :aria-label="label"
    :disabled="disabled"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="toggle__knob" />
  </button>
</template>

<style scoped>
.toggle {
  position: relative;
  width: 46px;
  height: 28px;
  flex: none;
  padding: 3px;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--text-3) 55%, transparent);
  display: flex;
  align-items: center;
  transition: background 0.22s var(--ease-soft);
  -webkit-tap-highlight-color: transparent;
}

.toggle--on {
  background: var(--rose-strong);
}

.toggle__knob {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.18);
  transition: transform 0.24s var(--ease-bounce);
}

.toggle--on .toggle__knob {
  transform: translateX(18px);
}

.toggle:disabled {
  opacity: 0.5;
}
</style>
