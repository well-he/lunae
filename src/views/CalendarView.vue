<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { useFrameTarget } from '@/composables/useFrameTarget'
import { phaseLabel } from '@/domain/prediction'
import { flowLabel, moodLabel, painLabel, symptomLabel } from '@/domain/options'
import type { DateContext } from '@/domain/types'
import {
  WEEKDAYS_CN,
  formatCN,
  formatCNFull,
  formatShortWeekday,
  monthLabel,
  monthMatrix,
  shiftMonth,
  startOfMonthISO,
  type ISODate,
} from '@/lib/date'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()
const frameTarget = useFrameTarget()

const initial = new Date(`${store.today}T12:00:00`)
const viewYear = ref(initial.getFullYear())
const viewMonth = ref(initial.getMonth() + 1)
const selectedDate = ref<ISODate>(store.today)

const monthCells = computed(() => monthMatrix(viewYear.value, viewMonth.value))
const rangeFrom = computed(() => monthCells.value[0].date)
const rangeTo = computed(() => monthCells.value[monthCells.value.length - 1].date)
const contexts = computed(() => store.dayContextsFor(rangeFrom.value, rangeTo.value))

interface CellData {
  date: ISODate
  day: number
  inMonth: boolean
  ctx?: DateContext
  log?: (typeof store.logs)[string]
  recordDots: string[]
}

const cellData = computed<CellData[]>(() =>
  monthCells.value.map((cell) => {
    const ctx = contexts.value.get(cell.date)
    const log = store.logs[cell.date]
    const dots: string[] = []
    if (log) {
      if (log.symptoms.length) dots.push('symptom')
      if (log.moods.length) dots.push('mood')
      if (log.intimacy?.had) dots.push('intimacy')
      if (log.note || log.temperature || log.weight) dots.push('note')
    }
    return { ...cell, ctx, log, recordDots: dots.slice(0, 3) }
  }),
)

const selectedContext = computed(() => contexts.value.get(selectedDate.value))
const selectedLog = computed(() => store.logs[selectedDate.value] ?? null)
const selectedCell = computed(() => cellData.value.find((cell) => cell.date === selectedDate.value))
const selectedInMonth = computed(() => Boolean(selectedCell.value?.inMonth))
const isCurrentMonth = computed(
  () =>
    viewYear.value === Number(store.today.slice(0, 4)) &&
    viewMonth.value === Number(store.today.slice(5, 7)),
)

const selectedLabel = computed(() => {
  const ctx = selectedContext.value
  if (!ctx) return ''
  if (ctx.isPeriod && ctx.periodDay) {
    return ctx.periodDay === 1 ? '经期第 1 天（开始）' : `经期第 ${ctx.periodDay} 天`
  }
  if (ctx.predictedPeriod && ctx.periodDay) return `预计经期第 ${ctx.periodDay} 天`
  if (ctx.isOvulation) return '预计排卵日'
  if (ctx.isFertile) return '易孕期'
  return phaseLabel(ctx.phase)
})

const backfillMode = ref(false)
const picked = ref<Set<ISODate>>(new Set())
const backfillSaving = ref(false)
const removeOpen = ref(false)
const removing = ref(false)

watch([viewYear, viewMonth], () => {
  const inMonth = isCurrentMonth.value
  selectedDate.value = inMonth ? store.today : startOfMonthISO(viewYear.value, viewMonth.value)
})

watch(
  () => store.today,
  () => {
    if (isCurrentMonth.value) selectedDate.value = store.today
  },
)

function shift(delta: number): void {
  const next = shiftMonth(viewYear.value, viewMonth.value, delta)
  viewYear.value = next.year
  viewMonth.value = next.month
}

function goToday(): void {
  const now = new Date(`${store.today}T12:00:00`)
  viewYear.value = now.getFullYear()
  viewMonth.value = now.getMonth() + 1
  selectedDate.value = store.today
}

let touchStartX = 0
let touchStartY = 0

function onTouchStart(event: TouchEvent): void {
  const touch = event.touches[0]
  if (!touch) return
  touchStartX = touch.clientX
  touchStartY = touch.clientY
}

function onTouchEnd(event: TouchEvent): void {
  const touch = event.changedTouches[0]
  if (!touch) return
  const dx = touch.clientX - touchStartX
  const dy = touch.clientY - touchStartY
  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) shift(dx < 0 ? 1 : -1)
}

function dayClass(cell: CellData): Record<string, boolean> {
  const ctx = cell.ctx
  return {
    'day--outside': !cell.inMonth,
    'day--period': Boolean(ctx?.isPeriod),
    'day--predicted': Boolean(ctx?.predictedPeriod),
    'day--ovulation': Boolean(ctx?.isOvulation),
    'day--fertile': Boolean(ctx?.isFertile && !ctx.isOvulation),
    'day--today': cell.date === store.today,
    'day--selected': cell.date === selectedDate.value && !backfillMode.value,
    'day--picked': backfillMode.value && picked.value.has(cell.date),
    'day--recorded': Boolean(cell.log),
  }
}

function dayAria(cell: CellData): string {
  const bits = [formatCNFull(cell.date)]
  const ctx = cell.ctx
  if (ctx?.isPeriod) bits.push('经期')
  else if (ctx?.predictedPeriod) bits.push('预计经期')
  else if (ctx?.isOvulation) bits.push('预计排卵日')
  else if (ctx?.isFertile) bits.push('易孕期')
  if (cell.log) bits.push('有记录')
  if (backfillMode.value && picked.value.has(cell.date)) bits.push('已选择')
  return bits.join('，')
}

function onDayClick(cell: CellData): void {
  selectedDate.value = cell.date
  if (!cell.inMonth) {
    viewYear.value = Number(cell.date.slice(0, 4))
    viewMonth.value = Number(cell.date.slice(5, 7))
  }
  if (backfillMode.value) {
    const next = new Set(picked.value)
    if (next.has(cell.date)) next.delete(cell.date)
    else next.add(cell.date)
    picked.value = next
  }
}

function startBackfill(): void {
  backfillMode.value = true
  picked.value = new Set()
}

function cancelBackfill(): void {
  backfillMode.value = false
  picked.value = new Set()
}

async function confirmBackfill(): Promise<void> {
  if (!picked.value.size || backfillSaving.value) return
  backfillSaving.value = true
  try {
    const dates = Array.from(picked.value).sort()
    const changed = await store.backfillPeriod(dates)
    cancelBackfill()
    ui.toast(changed ? `已补记 ${dates.length} 天经期` : '这些日期已经记录过啦', changed ? 'success' : 'default')
  } catch {
    ui.toast('补记失败，请稍后再试', 'error')
  } finally {
    backfillSaving.value = false
  }
}

async function removeSelectedDay(): Promise<void> {
  if (removing.value) return
  removing.value = true
  try {
    const changed = await store.removePeriodDate(selectedDate.value)
    removeOpen.value = false
    ui.toast(changed ? '已从经期记录中移除这一天' : '这一天没有经期记录', changed ? 'success' : 'default')
  } catch {
    ui.toast('操作失败，请稍后再试', 'error')
  } finally {
    removing.value = false
  }
}

function goRecord(): void {
  router.push(`/record/${selectedDate.value}`)
}
</script>

<template>
  <div class="page calendar">
    <header class="cal__head">
      <div>
        <p class="eyebrow">经期日历</p>
        <h1>{{ monthLabel(viewYear, viewMonth) }}</h1>
      </div>
      <div class="cal__nav">
        <button class="icon-btn" type="button" aria-label="上个月" @click="shift(-1)">
          <AppIcon name="chevron-left" :size="18" />
        </button>
        <button class="btn btn--ghost btn--xs cal__today" type="button" @click="goToday">回到今天</button>
        <button class="icon-btn" type="button" aria-label="下个月" @click="shift(1)">
          <AppIcon name="chevron-right" :size="18" />
        </button>
      </div>
    </header>

    <div v-if="backfillMode" class="pill-note pill-note--rose backfill-hint">
      <AppIcon name="calendar-plus" :size="16" />
      <span>点选需要补记的日期，可以连续选择多天。选好后点右下角「确认补记」。</span>
    </div>

    <section
      class="card cal-card"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div class="cal-weekdays" aria-hidden="true">
        <span v-for="weekday in WEEKDAYS_CN" :key="weekday">{{ weekday }}</span>
      </div>
      <div class="cal-grid">
        <button
          v-for="cell in cellData"
          :key="cell.date"
          type="button"
          class="day"
          :class="dayClass(cell)"
          :aria-label="dayAria(cell)"
          :aria-pressed="backfillMode ? picked.has(cell.date) : cell.date === selectedDate"
          @click="onDayClick(cell)"
        >
          <span class="day__num num">{{ cell.day }}</span>
          <span v-if="cell.recordDots.length" class="day__dots" aria-hidden="true">
            <i v-for="dot in cell.recordDots" :key="dot" class="day__dot" :class="`day__dot--${dot}`" />
          </span>
        </button>
      </div>
    </section>

    <div class="legend" aria-label="图例">
      <span class="legend__item"><i class="legend__mark legend__mark--period" />经期</span>
      <span class="legend__item"><i class="legend__mark legend__mark--predicted" />预测经期</span>
      <span class="legend__item"><i class="legend__mark legend__mark--ovulation" />排卵日</span>
      <span class="legend__item"><i class="legend__mark legend__mark--fertile" />易孕期</span>
    </div>
    <p class="tiny">左右滑动可以切换月份。预测仅供参考，不能作为避孕依据。</p>

    <section v-if="!backfillMode" class="card detail">
      <header class="detail__head">
        <div>
          <p class="tiny">{{ formatCN(selectedDate) }} · {{ formatShortWeekday(selectedDate) }}</p>
          <h2 class="detail__title">{{ selectedLabel || '这一天还没有记录' }}</h2>
        </div>
        <span v-if="selectedDate === store.today" class="badge">今天</span>
      </header>

      <template v-if="selectedLog">
        <p class="detail__summary">
          经量：{{ flowLabel(selectedLog.flow) }}　痛经：{{ painLabel(selectedLog.pain) }}　心情：{{
            selectedLog.moods.length ? selectedLog.moods.map(moodLabel).join('、') : '—'
          }}
        </p>
        <div v-if="selectedLog.symptoms.length" class="chip-row">
          <span
            v-for="symptom in selectedLog.symptoms"
            :key="symptom"
            class="chip chip--sm chip--on"
          >
            {{ symptomLabel(symptom) }}
          </span>
        </div>
        <p v-if="selectedLog.note" class="detail__note">{{ selectedLog.note }}</p>
        <div v-if="selectedLog.meds?.length || selectedLog.temperature || selectedLog.weight" class="detail__meta tiny">
          <span v-if="selectedLog.temperature">体温 {{ selectedLog.temperature }}℃</span>
          <span v-if="selectedLog.weight">体重 {{ selectedLog.weight }}kg</span>
          <span v-if="selectedLog.meds?.length">用药 {{ selectedLog.meds.join('、') }}</span>
        </div>
      </template>

      <p v-else-if="selectedContext?.predictedPeriod" class="muted">
        这是根据你的周期推算的预计经期。等真正来了，点一下记录就会变成实际记录。
      </p>
      <p v-else-if="selectedContext?.isFertile && !selectedContext.isOvulation" class="muted">
        预计易孕期。白带拉丝、基础体温轻微升高都是参考信号，但预测不能作为避孕依据。
      </p>
      <p v-else-if="selectedContext?.isOvulation" class="muted">
        预计排卵日。如果正在备孕，可以留意身体信号；预测会有 1–2 天误差。
      </p>
      <p v-else class="muted">想补记这一天的经量、痛经或心情？点下面的按钮开始记录。</p>

      <div class="detail__actions">
        <button class="btn btn--sm btn--ghost" type="button" @click="goRecord">
          <AppIcon name="edit" :size="15" />
          {{ selectedInMonth && selectedLog ? '编辑这一天' : '记录这一天' }}
        </button>
        <button v-if="selectedContext?.isPeriod" class="btn btn--text detail__remove" type="button" @click="removeOpen = true">
          这天不是经期
        </button>
      </div>
    </section>

    <button v-if="!backfillMode" class="btn" type="button" @click="startBackfill">
      <AppIcon name="calendar-plus" :size="18" />
      补记经期
    </button>

    <Teleport v-if="frameTarget" :to="frameTarget">
      <Transition name="fade">
        <div v-if="backfillMode" class="backfill-bar">
          <div class="grow">
            <strong>已选 {{ picked.size }} 天</strong>
            <p class="tiny">连续的日期会合并成一次经期</p>
          </div>
          <button class="btn btn--ghost btn--sm" type="button" @click="cancelBackfill">取消</button>
          <button
            class="btn btn--sm"
            type="button"
            :disabled="!picked.size || backfillSaving"
            @click="confirmBackfill"
          >
            确认补记
          </button>
        </div>
      </Transition>
    </Teleport>

    <BottomSheet
      v-model:open="removeOpen"
      title="从经期记录中移除？"
      :subtitle="`${formatCN(selectedDate)} 将不再算作经期日，预测会重新计算。`"
    >
      <p class="pill-note">
        <AppIcon name="info" :size="16" />
        <span>如果只是点错了，可以移除；经量、心情等每日记录不会被删除。</span>
      </p>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="removeOpen = false">取消</button>
        <button class="btn" type="button" :disabled="removing" @click="removeSelectedDay">确认移除</button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.calendar {
  gap: 14px;
}

.cal__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.cal__nav {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.cal__today {
  min-width: 76px;
  color: var(--text-2);
}

.cal-card {
  padding: 12px 8px;
  touch-action: pan-y;
}

.cal-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 0.6875rem;
  color: var(--text-3);
  margin-bottom: 6px;
}

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px 0;
}

.day {
  position: relative;
  height: 44px;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.day__num {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-size: 0.875rem;
  color: var(--text);
  border: 1.5px solid transparent;
  box-sizing: border-box;
  transition:
    background 0.18s var(--ease-soft),
    border-color 0.18s,
    color 0.18s,
    transform 0.18s;
}

.day:active .day__num {
  transform: scale(0.92);
}

.day--outside .day__num {
  color: var(--text-3);
  opacity: 0.55;
}

.day--outside .day__dots {
  opacity: 0.4;
}

.day--period .day__num {
  background: var(--rose-strong);
  color: #fff;
  font-weight: 700;
}

.day--predicted .day__num {
  border: 1.5px dashed var(--rose-strong);
  color: var(--rose-deep);
}

.day--ovulation .day__num {
  background: var(--lav);
  color: #2e2350;
  font-weight: 700;
}

.day--fertile .day__num {
  background: var(--lav-soft);
  color: var(--lav-deep);
}

.day--today .day__num {
  box-shadow: 0 0 0 3px var(--rose-line);
  font-weight: 700;
}

.day--selected .day__num {
  outline: 2px solid var(--rose-strong);
  outline-offset: 1px;
}

.day--picked .day__num {
  background: var(--rose-soft);
  border-color: var(--rose);
  color: var(--rose-deep);
  font-weight: 700;
}

.day--period.day--today .day__num {
  box-shadow: 0 0 0 3px var(--rose-line);
}

.day__dots {
  position: absolute;
  bottom: 1px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 2px;
}

.day__dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
}

.day__dot--symptom {
  background: var(--rose);
}

.day__dot--mood {
  background: var(--lav);
}

.day__dot--intimacy {
  background: var(--milk);
}

.day__dot--note {
  background: var(--text-3);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 0 4px;
  font-size: 0.75rem;
  color: var(--text-2);
}

.legend__item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.legend__mark {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  box-sizing: border-box;
  background: var(--rose-strong);
}

.legend__mark--predicted {
  background: transparent;
  border: 1.5px dashed var(--rose-strong);
}

.legend__mark--ovulation {
  background: var(--lav);
}

.legend__mark--fertile {
  background: var(--lav-soft);
}

.detail {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.detail__title {
  margin-top: 2px;
  font-size: 1rem;
}

.detail__summary {
  font-size: 0.8125rem;
  color: var(--text-2);
  line-height: 1.6;
}

.detail__note {
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--bg-soft);
  font-size: 0.8125rem;
  line-height: 1.65;
  color: var(--text-2);
}

.detail__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.detail__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 2px;
}

.detail__remove {
  color: var(--danger);
}

.backfill-hint {
  align-items: flex-start;
}

.backfill-bar {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: calc(78px + env(safe-area-inset-bottom));
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 20px;
  background: var(--card);
  box-shadow: var(--shadow-float);
}

.backfill-bar strong {
  font-size: 0.9375rem;
}

@media (max-width: 370px) {
  .cal__head {
    gap: 6px;
  }

  .cal__nav {
    gap: 2px;
  }

  .cal__nav .icon-btn {
    width: 32px;
    height: 32px;
  }

  .cal__today {
    min-width: 0;
    padding: 0 10px;
    font-size: 0.75rem;
  }
}
</style>
