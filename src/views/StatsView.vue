<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { EChartsOption } from 'echarts'
import AppIcon from '@/components/ui/AppIcon.vue'
import ChartCanvas from '@/components/ui/ChartCanvas.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { useChartPalette } from '@/composables/useChartPalette'
import { downloadLogsCsv } from '@/data/backup'
import type { Phase } from '@/domain/types'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()
const palette = useChartPalette()

const stats = computed(() => store.stats)

const regularity = computed(() => {
  const value = stats.value.regularity
  if (value === 'regular') return { label: '比较规律', tone: 'ok' as const }
  if (value === 'slight') return { label: '轻微波动', tone: 'neutral' as const }
  if (value === 'irregular') return { label: '波动较大', tone: 'milk' as const }
  return { label: '继续记录中', tone: 'neutral' as const }
})

const phaseText: Record<Phase, string> = {
  menstrual: '月经期',
  follicular: '卵泡期',
  fertile: '易孕期',
  ovulation: '排卵期',
  luteal: '黄体期',
  unknown: '—',
}

const cycleOption = computed<EChartsOption>(() => {
  const p = palette.value
  const series = stats.value.cycleSeries
  const values = series.map((item) => item.value)
  const min = values.length ? Math.min(...values) - 2 : 20
  const max = values.length ? Math.max(...values) + 2 : 35
  return {
    animationDuration: 500,
    grid: { left: 0, right: 6, top: 26, bottom: 0, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: p.card,
      borderColor: p.line,
      textStyle: { color: p.text, fontSize: 12 },
      formatter: (params: unknown) => {
        const list = params as { name: string; value: number }[]
        const item = list[0]
        return item ? `${item.name}<br/>周期长度 ${item.value} 天` : ''
      },
    },
    xAxis: {
      type: 'category',
      data: series.map((item) => item.label),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: p.text2, fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      min,
      max,
      splitNumber: 2,
      splitLine: { lineStyle: { color: p.line, type: 'dashed' } },
      axisLabel: { color: p.text3, fontSize: 10 },
    },
    series: [
      {
        type: 'bar',
        data: series.map((item, index) => ({
          value: item.value,
          itemStyle: {
            color: index === series.length - 1 ? p.strong : p.rose,
            borderRadius: [8, 8, 4, 4],
          },
        })),
        barWidth: '54%',
        label: {
          show: true,
          position: 'top',
          color: p.text2,
          fontSize: 10,
          formatter: '{c}',
        },
        markLine: {
          silent: true,
          symbol: 'none',
          label: { show: false },
          lineStyle: { color: p.lav, type: 'dashed', width: 1.2 },
          data: [{ yAxis: stats.value.avgCycle }],
        },
      },
    ],
  }
})

const periodOption = computed<EChartsOption>(() => {
  const p = palette.value
  const series = stats.value.periodSeries
  const values = series.map((item) => item.value)
  const min = values.length ? Math.max(0, Math.min(...values) - 1) : 2
  const max = values.length ? Math.max(...values) + 1 : 8
  return {
    animationDuration: 500,
    grid: { left: 0, right: 6, top: 26, bottom: 0, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: p.card,
      borderColor: p.line,
      textStyle: { color: p.text, fontSize: 12 },
      formatter: (params: unknown) => {
        const list = params as { name: string; value: number }[]
        const item = list[0]
        return item ? `${item.name}<br/>经期 ${item.value} 天` : ''
      },
    },
    xAxis: {
      type: 'category',
      data: series.map((item) => item.label),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: p.text2, fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      min,
      max,
      splitNumber: 2,
      splitLine: { lineStyle: { color: p.line, type: 'dashed' } },
      axisLabel: { color: p.text3, fontSize: 10 },
    },
    series: [
      {
        type: 'bar',
        data: series.map((item, index) => ({
          value: item.value,
          itemStyle: {
            color: index === series.length - 1 ? p.strong : p.milk,
            borderRadius: [8, 8, 4, 4],
          },
        })),
        barWidth: '46%',
        label: { show: true, position: 'top', color: p.text2, fontSize: 10, formatter: '{c}' },
        markLine: {
          silent: true,
          symbol: 'none',
          label: { show: false },
          lineStyle: { color: p.rose, type: 'dashed', width: 1.2 },
          data: [{ yAxis: stats.value.avgPeriod }],
        },
      },
    ],
  }
})

const painMoodData = computed(() => {
  const painByDate = new Map(stats.value.painSeries.map((item) => [item.startDate, item.value]))
  const moodByDate = new Map(stats.value.moodSeries.map((item) => [item.startDate, item.value]))
  const dates = Array.from(new Set([...painByDate.keys(), ...moodByDate.keys()])).sort()
  return {
    labels: dates.map((date) => `${Number(date.slice(5, 7))}月`),
    pain: dates.map((date) => painByDate.get(date) ?? null),
    mood: dates.map((date) => moodByDate.get(date) ?? null),
  }
})

const painMoodOption = computed<EChartsOption>(() => {
  const p = palette.value
  const data = painMoodData.value
  return {
    animationDuration: 500,
    grid: { left: 0, right: 8, top: 28, bottom: 28, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: p.card,
      borderColor: p.line,
      textStyle: { color: p.text, fontSize: 12 },
      formatter: (params: unknown) => {
        const list = params as { name: string; seriesName: string; value: number | null }[]
        const lines = list
          .filter((item) => item.value !== null)
          .map((item) => `${item.seriesName}：${item.value}`)
        return [list[0]?.name ?? '', ...lines].join('<br/>')
      },
    },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 7,
      itemHeight: 7,
      textStyle: { color: p.text2, fontSize: 10 },
    },
    xAxis: {
      type: 'category',
      data: data.labels,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: p.text2, fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 5,
      splitNumber: 5,
      splitLine: { lineStyle: { color: p.line, type: 'dashed' } },
      axisLabel: { color: p.text3, fontSize: 10 },
    },
    series: [
      {
        name: '痛经（0–4）',
        type: 'line',
        data: data.pain,
        smooth: true,
        connectNulls: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 2.5, color: p.strong },
        itemStyle: { color: p.strong },
        areaStyle: { color: p.soft, opacity: 0.6 },
      },
      {
        name: '心情（1–5）',
        type: 'line',
        data: data.mood,
        smooth: true,
        connectNulls: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 2.2, color: p.lav, type: 'dashed' },
        itemStyle: { color: p.lav },
      },
    ],
  }
})

const hasCycleData = computed(() => stats.value.cycleSeries.length > 0)
const hasPeriodData = computed(() => stats.value.periodSeries.length > 0)
const hasPainMood = computed(() => painMoodData.value.labels.length > 0)
const hasSymptoms = computed(() => stats.value.symptomTop.length > 0)
const hasMoods = computed(() => stats.value.moodCounts.some((item) => item.count > 0))

const topSymptomPhase = computed(() => {
  const top = stats.value.symptomTop[0]
  return top?.dominantPhase ? phaseText[top.dominantPhase] : ''
})

function exportCsv(): void {
  const filename = downloadLogsCsv(store.logList)
  ui.toast(`已导出 ${filename}`, 'success', 3200)
}

function goReport(): void {
  router.push('/report')
}
</script>

<template>
  <div class="page stats">
    <header>
      <p class="eyebrow">近 {{ stats.cycleSeries.length || stats.sampleSize || 6 }} 个周期</p>
      <h1>我的周期</h1>
      <p class="muted stats__meta">
        已记录 {{ stats.totalCycles }} 个周期 · {{ stats.trackedDays }} 天记录
      </p>
    </header>

    <section v-if="!stats.hasEnough" class="card empty">
      <div class="empty__icon"><AppIcon name="chart" :size="26" /></div>
      <h2>记录几个周期，这里会长出你的节律</h2>
      <p class="muted">
        先记录一次经期开始，就能看到周期长度和预测依据。记录越多，统计和预测越贴近你。
      </p>
      <div class="row">
        <RouterLink to="/record" class="btn btn--sm">记录今天</RouterLink>
        <RouterLink to="/calendar" class="btn btn--ghost btn--sm">补记经期</RouterLink>
      </div>
    </section>

    <template v-else>
      <div class="grid-2">
        <div class="card summary">
          <p class="muted summary__label">平均周期</p>
          <p class="summary__value num">{{ stats.avgCycle }}<span>天</span></p>
          <p class="tiny" v-if="stats.minCycle !== null">
            范围 {{ stats.minCycle }}–{{ stats.maxCycle }} 天
          </p>
          <p class="tiny" v-else>还需要更多周期</p>
        </div>
        <div class="card summary">
          <p class="muted summary__label">平均经期</p>
          <p class="summary__value num">{{ stats.avgPeriod }}<span>天</span></p>
          <p class="tiny">基于已记录的经期天数</p>
        </div>
      </div>

      <div class="regularity">
        <span class="badge" :class="{ 'badge--milk': regularity.tone === 'milk' }">
          {{ regularity.label }}
        </span>
        <span class="tiny">
          {{
            stats.sampleSize >= 3
              ? `近 ${stats.sampleSize} 个周期波动约 ±${stats.stdDev} 天`
              : '记录 3 个以上周期后，会显示规律度'
          }}
        </span>
      </div>

      <section class="card chart-card">
        <header class="chart-card__head">
          <div>
            <h2>周期长度</h2>
            <p class="tiny">上一次经期开始到这一次的间隔</p>
          </div>
          <span class="badge badge--neutral">天</span>
        </header>
        <ChartCanvas
          v-if="hasCycleData"
          :option="cycleOption"
          :height="180"
          aria-label="周期长度柱状图"
        />
        <p v-else class="muted">至少需要两个周期才能计算长度。</p>
      </section>

      <section class="card chart-card">
        <header class="chart-card__head">
          <div>
            <h2>经期天数</h2>
            <p class="tiny">每次经期持续的天数</p>
          </div>
          <span class="badge badge--milk">天</span>
        </header>
        <ChartCanvas
          v-if="hasPeriodData"
          :option="periodOption"
          :height="170"
          aria-label="经期天数柱状图"
        />
        <p v-else class="muted">记录经期结束日期后，这里会显示每次的天数。</p>
      </section>

      <section class="card chart-card">
        <header class="chart-card__head">
          <div>
            <h2>痛经与心情</h2>
            <p class="tiny">每个周期的平均值，低谷不代表你不够努力</p>
          </div>
        </header>
        <ChartCanvas
          v-if="hasPainMood"
          :option="painMoodOption"
          :height="210"
          aria-label="痛经与心情趋势折线图"
        />
        <p v-else class="muted">记录痛经程度或心情后，这里会出现趋势。</p>
      </section>

      <section class="card symptom-card">
        <header class="chart-card__head">
          <div>
            <h2>常见症状</h2>
            <p class="tiny">记录次数越多，越能看出身体的模式</p>
          </div>
        </header>
        <div v-if="hasSymptoms" class="symptom-list">
          <div v-for="item in stats.symptomTop" :key="item.id" class="symptom">
            <span class="symptom__label">{{ item.label }}</span>
            <div class="symptom__track">
              <div class="symptom__fill" :style="{ width: `${Math.max(8, item.share)}%` }" />
            </div>
            <span class="symptom__count num">{{ item.count }}次</span>
          </div>
          <p v-if="topSymptomPhase" class="tiny symptom__hint">
            最常出现在 <strong>{{ topSymptomPhase }}</strong> 的症状，可以在记录里多留意。
          </p>
        </div>
        <p v-else class="muted">还没有症状记录，下次经期试着勾选一两个吧。</p>
      </section>

      <section class="card mood-card">
        <header class="chart-card__head">
          <div>
            <h2>心情分布</h2>
            <p class="tiny">经期情绪起伏是正常的生理反应</p>
          </div>
        </header>
        <div v-if="hasMoods" class="mood-list">
          <div v-for="mood in stats.moodCounts" :key="mood.id" class="mood-item" :class="{ 'mood-item--off': !mood.count }">
            <span class="mood-item__emoji" aria-hidden="true">{{ mood.emoji }}</span>
            <span class="mood-item__label">{{ mood.label }}</span>
            <span class="mood-item__count num">{{ mood.count }}</span>
          </div>
        </div>
        <p v-else class="muted">还没有心情记录。</p>
      </section>

      <section class="insights">
        <h2 class="section-label">给你的小结</h2>
        <ul class="insight-list">
          <li v-for="(insight, index) in stats.insights" :key="index" class="insight">
            <AppIcon name="sparkles" :size="16" class="insight__icon" />
            <span>{{ insight }}</span>
          </li>
        </ul>
      </section>

      <div class="stats__actions">
        <button class="btn" type="button" @click="goReport">
          <AppIcon name="file" :size="18" />
          导出健康报告 PDF
        </button>
        <button class="btn btn--ghost" type="button" @click="exportCsv">
          <AppIcon name="download" :size="18" />
          导出记录 CSV
        </button>
      </div>
    </template>

    <p class="tiny stats__disclaimer">
      统计基于你本机记录的数据。预测与统计仅供参考，不替代医生诊断。
    </p>
  </div>
</template>

<style scoped>
.stats {
  gap: 16px;
}

.stats__meta {
  margin-top: 4px;
}

.summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.summary__label {
  font-size: 0.75rem;
}

.summary__value {
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.2;
}

.summary__value span {
  margin-left: 3px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-2);
}

.regularity {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 4px;
  flex-wrap: wrap;
}

.chart-card,
.symptom-card,
.mood-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chart-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.chart-card__head h2 {
  font-size: 1rem;
}

.symptom-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.symptom {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.875rem;
}

.symptom__label {
  width: 4.5rem;
  flex: none;
  color: var(--text-2);
}

.symptom__track {
  flex: 1;
  height: 8px;
  border-radius: 4px;
  background: var(--rose-soft);
  overflow: hidden;
}

.symptom__fill {
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--rose), var(--rose-strong));
  transition: width 0.5s var(--ease-soft);
}

.symptom__count {
  width: 2.5rem;
  flex: none;
  text-align: right;
  font-size: 0.75rem;
  color: var(--text-2);
}

.symptom__hint {
  margin-top: 2px;
}

.mood-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.mood-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--bg-soft);
  font-size: 0.8125rem;
}

.mood-item--off {
  opacity: 0.5;
}

.mood-item__emoji {
  font-size: 1rem;
}

.mood-item__label {
  flex: 1;
  color: var(--text-2);
}

.mood-item__count {
  font-weight: 700;
  color: var(--text);
}

.insights {
  padding: 0 4px;
}

.insight-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.insight {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 0.8125rem;
  line-height: 1.65;
  color: var(--text-2);
}

.insight__icon {
  flex: none;
  margin-top: 2px;
  color: var(--lav);
}

.stats__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 2px;
}

.empty {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}

.empty__icon {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.empty h2 {
  font-size: 1rem;
}

.stats__disclaimer {
  text-align: center;
}
</style>
