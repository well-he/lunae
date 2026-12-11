<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { EChartsOption } from 'echarts'
import { echarts } from '@/lib/charts'

const props = withDefaults(
  defineProps<{
    option: EChartsOption
    height?: number
    ariaLabel?: string
  }>(),
  { height: 180, ariaLabel: '统计图表' },
)

const el = ref<HTMLDivElement | null>(null)
type ChartInstance = ReturnType<typeof echarts.init>
let chart: ChartInstance | null = null
let observer: ResizeObserver | null = null

onMounted(() => {
  if (!el.value) return
  chart = echarts.init(el.value, undefined, { renderer: 'canvas' })
  chart.setOption(props.option)
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(el.value)
})

watch(
  () => props.option,
  (option) => {
    chart?.setOption(option, true)
  },
  { deep: true },
)

onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div
    ref="el"
    class="chart"
    :style="{ height: `${height}px` }"
    role="img"
    :aria-label="ariaLabel"
  />
</template>

<style scoped>
.chart {
  width: 100%;
}
</style>
