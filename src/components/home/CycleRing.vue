<script setup lang="ts">
import { computed } from 'vue'
import type { Prediction } from '@/domain/types'
import { buildRingLayout, phaseLabel } from '@/domain/prediction'
import { formatCN } from '@/lib/date'

const props = defineProps<{ prediction: Prediction }>()

const SIZE = 260
const CENTER = 130
const RADIUS = 100
const STROKE = 18

const layout = computed(() => buildRingLayout(props.prediction, RADIUS))

const segments = computed(() => {
  const { circumference, cycleLength } = layout.value
  return layout.value.segments.map((segment) => ({
    key: segment.key,
    length: (segment.days / cycleLength) * circumference,
    offset: -((segment.startDay - 1) / cycleLength) * circumference,
  }))
})

const marker = computed(() => {
  const day = layout.value.markerDay
  if (!day) return null
  const angle = ((day - 1) / layout.value.cycleLength) * Math.PI * 2 - Math.PI / 2
  return { x: CENTER + Math.cos(angle) * RADIUS, y: CENTER + Math.sin(angle) * RADIUS }
})

const phaseText = computed(() => phaseLabel(props.prediction.phase))

const mainText = computed(() => {
  const p = props.prediction
  if (p.basis === 'none' || !p.lastStart) return '从今天开始'
  if (p.isOnPeriod && p.periodDay !== null) return `第 ${p.periodDay} 天`
  if (p.daysLate > 0) return `推迟 ${p.daysLate} 天`
  if (p.phase === 'ovulation') return '排卵日'
  if (p.daysUntilNext !== null) return `还有 ${Math.max(0, p.daysUntilNext)} 天`
  return '—'
})

const subText = computed(() => {
  const p = props.prediction
  if (p.basis === 'none' || !p.lastStart) return '记录一次经期就能开始推算'
  if (p.isOnPeriod) return `本周期共 ${p.cycleLength} 天`
  if (p.daysLate > 0) return `预计 ${formatCN(p.nextStart as string)}，别太焦虑`
  if (p.irregular && p.nextStartMin && p.nextStartMax) {
    return `预计 ${formatCN(p.nextStartMin)}–${formatCN(p.nextStartMax)}`
  }
  if (p.phase === 'ovulation') return '易孕期中最关键的一天'
  return `本周期共 ${p.cycleLength} 天`
})

const ariaLabel = computed(() => {
  const p = props.prediction
  if (p.basis === 'none') return '周期环：还没有记录经期'
  if (p.isOnPeriod && p.periodDay) {
    return `周期环：经期第 ${p.periodDay} 天，周期长度约 ${p.cycleLength} 天`
  }
  return `周期环：${phaseText.value}，距离下次经期 ${p.daysUntilNext ?? 0} 天，周期长度约 ${p.cycleLength} 天`
})

const compact = computed(() => mainText.value.length > 5)
</script>

<template>
  <div class="ring" role="img" :aria-label="ariaLabel">
    <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="ring__svg" aria-hidden="true">
      <g :transform="`rotate(-90 ${CENTER} ${CENTER})`">
        <circle
          :cx="CENTER"
          :cy="CENTER"
          :r="RADIUS"
          fill="none"
          stroke="var(--rose-soft)"
          :stroke-width="STROKE"
        />
        <circle
          v-for="segment in segments"
          :key="segment.key"
          :class="`ring__seg ring__seg--${segment.key}`"
          :cx="CENTER"
          :cy="CENTER"
          :r="RADIUS"
          fill="none"
          :stroke-width="STROKE"
          :stroke-dasharray="`${segment.length} ${layout.circumference}`"
          :stroke-dashoffset="segment.offset"
        />
        <circle
          v-if="marker"
          :cx="marker.x"
          :cy="marker.y"
          :r="9"
          fill="var(--card)"
          stroke="var(--rose-strong)"
          stroke-width="4"
          class="ring__marker"
        />
      </g>
      <circle
        v-if="marker"
        :cx="marker.x"
        :cy="marker.y"
        r="13"
        fill="none"
        stroke="var(--rose)"
        stroke-width="2"
        class="ring__halo"
      />
    </svg>
    <div class="ring__center" :class="`ring__center--${prediction.phase}`">
      <span class="ring__phase">{{ phaseText }}</span>
      <span class="ring__main num" :class="{ 'ring__main--compact': compact }">{{ mainText }}</span>
      <span class="ring__sub">{{ subText }}</span>
    </div>
  </div>
</template>

<style scoped>
.ring {
  position: relative;
  width: min(260px, 68vw);
  aspect-ratio: 1;
  margin: 0 auto;
}

.ring__svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.ring__seg {
  stroke-linecap: butt;
  transition: stroke-dasharray 0.6s var(--ease-soft);
}

.ring__seg--menstrual {
  stroke: var(--rose);
  stroke-linecap: round;
  filter: drop-shadow(0 4px 10px color-mix(in srgb, var(--rose) 35%, transparent));
}

.ring__seg--ovulation {
  stroke: var(--lav);
}

.ring__seg--luteal {
  stroke: var(--milk);
}

.ring__marker {
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.18));
}

.ring__halo {
  transform-box: fill-box;
  transform-origin: center;
  animation: haloPulse 2.8s var(--ease-soft) infinite;
  opacity: 0.55;
}

@keyframes haloPulse {
  0%,
  100% {
    transform: scale(0.9);
    opacity: 0.55;
  }
  50% {
    transform: scale(1.35);
    opacity: 0;
  }
}

.ring__center {
  position: absolute;
  inset: 18%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  text-align: center;
  pointer-events: none;
}

.ring__phase {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-2);
}

.ring__main {
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.15;
  color: var(--text);
}

.ring__main--compact {
  font-size: 1.5rem;
}

.ring__sub {
  max-width: 150px;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--text-3);
}

.ring__center--menstrual .ring__phase {
  color: var(--rose-deep);
}

.ring__center--ovulation .ring__phase,
.ring__center--fertile .ring__phase {
  color: var(--lav-deep);
}

.ring__center--luteal .ring__phase {
  color: var(--milk-deep);
}

@media (max-width: 360px) {
  .ring__main {
    font-size: 1.75rem;
  }
  .ring__main--compact {
    font-size: 1.25rem;
  }
}
</style>
