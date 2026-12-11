<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    min: number
    max: number
    unit?: string
    step?: number
    label?: string
  }>(),
  { unit: '天', step: 1, label: '' },
)

const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>()

const canDecrease = computed(() => props.modelValue > props.min)
const canIncrease = computed(() => props.modelValue < props.max)

function change(delta: number): void {
  const next = Math.min(props.max, Math.max(props.min, props.modelValue + delta * props.step))
  if (next !== props.modelValue) emit('update:modelValue', next)
}
</script>

<template>
  <div class="stepper" role="group" :aria-label="label || '数值调整'">
    <button
      type="button"
      class="stepper__btn"
      :disabled="!canDecrease"
      :aria-label="`减少${label}`"
      @click="change(-1)"
    >
      <span aria-hidden="true">−</span>
    </button>
    <div class="stepper__value">
      <span class="num">{{ modelValue }}</span>
      <span class="stepper__unit">{{ unit }}</span>
    </div>
    <button
      type="button"
      class="stepper__btn"
      :disabled="!canIncrease"
      :aria-label="`增加${label}`"
      @click="change(1)"
    >
      <span aria-hidden="true">+</span>
    </button>
  </div>
</template>

<style scoped>
.stepper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px;
  background: var(--card-muted);
  border-radius: 20px;
  border: 1px solid var(--line);
}

.stepper__btn {
  width: 42px;
  height: 42px;
  flex: none;
  border: 0;
  border-radius: 50%;
  background: var(--card);
  color: var(--rose-strong);
  font-size: 1.375rem;
  font-weight: 600;
  line-height: 1;
  box-shadow: var(--shadow-soft);
  display: grid;
  place-items: center;
  transition:
    transform 0.16s var(--ease-soft),
    opacity 0.16s;
}

.stepper__btn:active {
  transform: scale(0.94);
}

.stepper__btn:disabled {
  opacity: 0.35;
}

.stepper__value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--text);
}

.stepper__unit {
  font-size: 0.8125rem;
  color: var(--text-2);
  font-weight: 500;
}
</style>
