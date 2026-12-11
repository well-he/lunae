<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { downloadLogsCsv } from '@/data/backup'
import { effectiveEnd } from '@/domain/periods'
import { flowLabel, GOAL_LABEL, painLabel } from '@/domain/options'
import { diffDays, formatCN, formatCNFull, todayISO } from '@/lib/date'
import type { Phase } from '@/domain/types'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()

const stats = computed(() => store.stats)
const prediction = computed(() => store.prediction)

const reportDate = computed(() => formatCNFull(todayISO()))

const rangeLabel = computed(() => {
  const starts = store.cycles.map((cycle) => cycle.startDate).sort()
  if (!starts.length) return '暂无经期记录'
  return `${formatCNFull(starts[0])} — ${formatCNFull(store.today)}`
})

const regularityText = computed(() => {
  const map = {
    regular: '比较规律',
    slight: '轻微波动',
    irregular: '波动较大',
    unknown: '记录不足',
  } as const
  return map[stats.value.regularity]
})

const cycleRows = computed(() => {
  const ascending = [...store.cycles]
    .filter((cycle) => cycle.startDate <= store.today)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
  return ascending
    .map((cycle, index) => {
      const periodDays = cycle.endDate
        ? diffDays(cycle.startDate, cycle.endDate) + 1
        : Math.max(1, diffDays(cycle.startDate, effectiveEnd(cycle, store.today)) + 1)
      const cycleLength = index > 0 ? diffDays(ascending[index - 1].startDate, cycle.startDate) : null
      return {
        start: cycle.startDate,
        end: cycle.endDate ?? '进行中',
        cycleLength,
        periodDays,
      }
    })
    .slice(-12)
    .reverse()
})

const painAverage = computed(() => {
  const pains = store.logList.filter((log) => log.pain !== undefined).map((log) => log.pain as number)
  if (!pains.length) return null
  return Math.round((pains.reduce((sum, value) => sum + value, 0) / pains.length) * 10) / 10
})

const moodSummary = computed(() =>
  stats.value.moodCounts
    .filter((mood) => mood.count > 0)
    .map((mood) => `${mood.label} ${mood.count} 次`)
    .join('、'),
)

const notes = computed(() =>
  store.logList
    .filter((log) => log.note || log.meds?.length)
    .slice(-10)
    .reverse()
    .map((log) => ({
      date: log.date,
      meds: log.meds?.join('、') ?? '',
      note: log.note ?? '',
      flow: flowLabel(log.flow),
      pain: painLabel(log.pain),
    })),
)

const nextPeriodText = computed(() => {
  const p = prediction.value
  if (!p.nextStart) return '暂无预测（还需要记录经期）'
  const base = formatCNFull(p.nextStart)
  if (p.daysLate > 0) return `${base}（已推迟 ${p.daysLate} 天）`
  if (p.irregular && p.nextStartMin && p.nextStartMax) {
    return `${formatCNFull(p.nextStartMin)} — ${formatCNFull(p.nextStartMax)}（预测区间）`
  }
  return base
})

const phaseLabelText: Record<Phase, string> = {
  menstrual: '月经期',
  follicular: '卵泡期',
  fertile: '易孕期',
  ovulation: '排卵期',
  luteal: '黄体期',
  unknown: '待记录',
}

function printReport(): void {
  window.print()
}

function exportCsv(): void {
  if (!store.logList.length) {
    ui.toast('还没有可导出的每日记录')
    return
  }
  const filename = downloadLogsCsv(store.logList)
  ui.toast(`已导出 ${filename}`, 'success', 3200)
}
</script>

<template>
  <div class="page report-page">
    <PageHeader title="健康报告" eyebrow="就医时出示" fallback="/stats" />

    <div class="report-toolbar no-print">
      <button class="btn btn--sm" type="button" @click="printReport">
        <AppIcon name="download" :size="16" />
        打印 / 存为 PDF
      </button>
      <button class="btn btn--ghost btn--sm" type="button" @click="exportCsv">导出 CSV</button>
    </div>
    <p class="tiny report-hint no-print">
      在打印对话框里选择「另存为 PDF」，就可以保存或分享给医生。报告只包含本机记录的内容。
    </p>

    <section class="report-sheet">
      <header class="report-head">
        <div class="report-brand">
          <span class="report-logo" aria-hidden="true"><AppIcon name="moon" :size="22" /></span>
          <div>
            <strong>Lunae 月月</strong>
            <span>生理期健康记录报告</span>
          </div>
        </div>
        <div class="report-meta">
          <span>生成日期</span>
          <strong>{{ reportDate }}</strong>
        </div>
      </header>

      <div class="report-title">
        <h1>月经周期健康记录</h1>
        <p>记录范围：{{ rangeLabel }} · 由用户本机生成，未上传服务器</p>
      </div>

      <section class="report-section">
        <h2>一、基本信息</h2>
        <div class="report-grid">
          <div><span>记录周期</span><strong>{{ stats.totalCycles }} 个</strong></div>
          <div><span>记录天数</span><strong>{{ stats.trackedDays }} 天</strong></div>
          <div><span>平均周期</span><strong>{{ stats.avgCycle }} 天</strong></div>
          <div><span>平均经期</span><strong>{{ stats.avgPeriod }} 天</strong></div>
          <div><span>周期规律性</span><strong>{{ regularityText }}</strong></div>
          <div><span>记录目的</span><strong>{{ GOAL_LABEL[store.settings.goal] }}</strong></div>
          <div><span>平均痛经程度</span><strong>{{ painAverage === null ? '未记录' : `${painAverage} / 4` }}</strong></div>
          <div><span>预测依据</span><strong>{{ stats.sampleSize >= 3 ? `近 ${stats.sampleSize} 个周期加权平均` : '平均周期设置值' }}</strong></div>
        </div>
        <p v-if="stats.sampleSize >= 3" class="report-note">
          近 {{ stats.sampleSize }} 个周期长度波动约 ±{{ stats.stdDev }} 天。
        </p>
      </section>

      <section class="report-section">
        <h2>二、近期经期记录</h2>
        <table v-if="cycleRows.length" class="report-table">
          <thead>
            <tr>
              <th>开始日期</th>
              <th>结束日期</th>
              <th>周期长度</th>
              <th>经期天数</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in cycleRows" :key="row.start">
              <td>{{ row.start }}</td>
              <td>{{ row.end }}</td>
              <td>{{ row.cycleLength ? `${row.cycleLength} 天` : '—' }}</td>
              <td>{{ row.periodDays }} 天</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="report-note">暂无经期记录。</p>
      </section>

      <section class="report-section">
        <h2>三、症状与情绪</h2>
        <div v-if="stats.symptomTop.length" class="report-block">
          <p class="report-label">常见症状（按记录次数）</p>
          <ul class="report-list">
            <li v-for="item in stats.symptomTop" :key="item.id">
              <span>{{ item.label }}</span>
              <span>{{ item.count }} 次<template v-if="item.dominantPhase"> · 多出现在{{ phaseLabelText[item.dominantPhase] }}</template></span>
            </li>
          </ul>
        </div>
        <p v-else class="report-note">暂无症状记录。</p>
        <p v-if="moodSummary" class="report-note">心情记录：{{ moodSummary }}。</p>
        <p v-else class="report-note">暂无心情记录。</p>
      </section>

      <section class="report-section">
        <h2>四、用药与备注</h2>
        <ul v-if="notes.length" class="report-notes">
          <li v-for="item in notes" :key="item.date">
            <span class="report-notes__date">{{ item.date }}</span>
            <span class="report-notes__body">
              <template v-if="item.meds">用药：{{ item.meds }}。 </template>
              <template v-if="item.flow !== '—'">经量：{{ item.flow }}。 </template>
              <template v-if="item.pain !== '—'">痛经：{{ item.pain }}。 </template>
              <template v-if="item.note">{{ item.note }}</template>
            </span>
          </li>
        </ul>
        <p v-else class="report-note">暂无用药或备注记录。</p>
      </section>

      <section class="report-section">
        <h2>五、周期预测</h2>
        <div class="report-grid report-grid--prediction">
          <div><span>下次经期预计</span><strong>{{ nextPeriodText }}</strong></div>
          <div>
            <span>预计排卵日</span>
            <strong>{{ prediction.ovulation ? formatCN(prediction.ovulation) : '—' }}</strong>
          </div>
          <div>
            <span>预计易孕期</span>
            <strong>
              {{ prediction.fertileStart && prediction.fertileEnd ? `${formatCN(prediction.fertileStart)} – ${formatCN(prediction.fertileEnd)}` : '—' }}
            </strong>
          </div>
          <div><span>黄体期长度</span><strong>{{ store.settings.lutealLength }} 天</strong></div>
        </div>
      </section>

      <footer class="report-foot">
        <p>
          <strong>免责声明：</strong>本报告基于用户自行记录的数据生成，周期预测为估算值，可能存在误差，不能作为避孕依据，也不构成医疗诊断或治疗建议。请结合临床检查，由医生作出判断。
        </p>
        <p class="report-sign">Lunae 月月 · 本地生成 · {{ reportDate }}</p>
      </footer>
    </section>

    <div class="report-actions no-print">
      <button class="btn" type="button" @click="printReport">
        <AppIcon name="file" :size="17" />
        打印 / 存为 PDF
      </button>
      <button class="btn btn--text" type="button" @click="router.push('/me')">回到我的</button>
    </div>
  </div>
</template>

<style scoped>
.report-page {
  gap: 14px;
}

.report-toolbar {
  display: flex;
  gap: 10px;
}

.report-toolbar .btn {
  width: auto;
}

.report-hint {
  margin-top: -6px;
}

.report-sheet {
  background: #fff;
  color: #241d21;
  border-radius: 20px;
  padding: 22px 20px;
  box-shadow: 0 10px 30px rgba(74, 59, 71, 0.12);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.report-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 2px solid #c73a63;
}

.report-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.report-logo {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: #ffe4ec;
  color: #8f1f43;
}

.report-brand strong {
  display: block;
  font-size: 0.9375rem;
  color: #241d21;
}

.report-brand span {
  font-size: 0.75rem;
  color: #6b5a66;
}

.report-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 0.7rem;
  color: #6b5a66;
}

.report-meta strong {
  font-size: 0.75rem;
  color: #241d21;
}

.report-title h1 {
  font-size: 1.375rem;
  color: #241d21;
}

.report-title p {
  margin-top: 4px;
  font-size: 0.7rem;
  color: #6b5a66;
}

.report-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.report-section h2 {
  font-size: 0.9375rem;
  color: #8f1f43;
  padding-left: 8px;
  border-left: 3px solid #f47c9b;
}

.report-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.report-grid > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #fdf6f8;
}

.report-grid span {
  font-size: 0.65rem;
  color: #6b5a66;
}

.report-grid strong {
  font-size: 0.8125rem;
  color: #241d21;
  line-height: 1.5;
}

.report-grid--prediction > div {
  background: #f8f4fd;
}

.report-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.7rem;
}

.report-table th {
  text-align: left;
  padding: 6px 8px;
  background: #f7eef1;
  color: #6b5a66;
  font-weight: 600;
}

.report-table td {
  padding: 7px 8px;
  border-bottom: 1px solid #f0e4e8;
  color: #241d21;
}

.report-note {
  font-size: 0.7rem;
  line-height: 1.7;
  color: #6b5a66;
}

.report-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.report-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: #6b5a66;
}

.report-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.report-list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.7rem;
  color: #241d21;
  padding-bottom: 3px;
  border-bottom: 1px dashed #f0e4e8;
}

.report-list li span:last-child {
  color: #6b5a66;
  text-align: right;
}

.report-notes {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.report-notes li {
  display: flex;
  gap: 8px;
  font-size: 0.7rem;
  line-height: 1.7;
}

.report-notes__date {
  flex: none;
  color: #8f1f43;
  font-weight: 600;
}

.report-notes__body {
  color: #4a3b47;
}

.report-foot {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid #f0e4e8;
}

.report-foot p {
  font-size: 0.65rem;
  line-height: 1.75;
  color: #6b5a66;
}

.report-sign {
  text-align: right;
  color: #9a8a96 !important;
}

.report-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
