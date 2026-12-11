<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import { useFrameTarget } from '@/composables/useFrameTarget'
import { useCycleStore, logHasContent } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import {
  DISCHARGE_OPTIONS,
  FLOW_OPTIONS,
  MED_OPTIONS,
  MOOD_OPTIONS,
  PAIN_OPTIONS,
  SYMPTOM_OPTIONS,
} from '@/domain/options'
import { emptyDayLog } from '@/domain/defaults'
import { phaseLabel } from '@/domain/prediction'
import { effectiveEnd } from '@/domain/periods'
import type { Cycle, DayLog, DischargeId, Flow, MoodId, Pain, SymptomId } from '@/domain/types'
import {
  addDays,
  formatCN,
  formatCNFull,
  formatShortWeekday,
  isValidISO,
  type ISODate,
} from '@/lib/date'

const store = useCycleStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()
const frameTarget = useFrameTarget()

const date = computed<ISODate>(() => {
  const param = route.params.date
  if (typeof param === 'string' && isValidISO(param) && param <= store.today) return param
  return store.today
})

const isToday = computed(() => date.value === store.today)
const existingLog = computed(() => store.logs[date.value] ?? null)
const existingContent = computed(() => logHasContent(existingLog.value))

const draft = ref<DayLog>(emptyDayLog(date.value))
const moreOpen = ref(false)
const saving = ref(false)
const pickerOpen = ref(false)
const dateInput = ref(date.value)
const removeLogOpen = ref(false)
const removePeriodOpen = ref(false)
const leaveOpen = ref(false)
const allowLeave = ref(false)
const saveSection = ref<HTMLElement | null>(null)
const saveSectionVisible = ref(false)
let saveObserver: IntersectionObserver | null = null
let pendingPath: string | null = null

onMounted(() => {
  if (!saveSection.value) return
  saveObserver = new IntersectionObserver(
    (entries) => {
      saveSectionVisible.value = entries[0]?.isIntersecting ?? false
    },
    { threshold: 0.25 },
  )
  saveObserver.observe(saveSection.value)
})

onBeforeUnmount(() => {
  saveObserver?.disconnect()
})

function cloneLog(log: DayLog): DayLog {
  return {
    ...log,
    symptoms: [...log.symptoms],
    moods: [...log.moods],
    meds: log.meds ? [...log.meds] : undefined,
    intimacy: log.intimacy ? { ...log.intimacy } : undefined,
  }
}

function hasMoreFields(log: DayLog): boolean {
  return Boolean(
    log.discharge ||
      log.temperature ||
      log.weight ||
      log.intimacy?.had ||
      log.meds?.length ||
      log.note,
  )
}

watch(
  [date, () => store.logs[date.value]?.updatedAt],
  () => {
    draft.value = cloneLog(store.logs[date.value] ?? emptyDayLog(date.value))
    moreOpen.value = hasMoreFields(draft.value)
    dateInput.value = date.value
  },
  { immediate: true },
)

const context = computed(() => store.dayContextsFor(date.value, date.value).get(date.value))

const subtitle = computed(() => {
  const ctx = context.value
  if (ctx?.isPeriod && ctx.periodDay) return `经期第 ${ctx.periodDay} 天 · 今天也要照顾好自己`
  if (ctx?.predictedPeriod) return '预计经期 · 记录能帮你看清自己的规律'
  if (ctx && ctx.cycleDay && ctx.cycleDay > 0) {
    return `${phaseLabel(ctx.phase)} · 本周期第 ${ctx.cycleDay} 天`
  }
  return '从今天开始记录吧，任选一项也可以'
})

const coveringCycle = computed<Cycle | null>(() => {
  const target = date.value
  const candidates = store.cycles.filter((cycle) => {
    const end = effectiveEnd(cycle, store.today)
    return cycle.startDate <= target && target <= end
  })
  return candidates.length ? candidates[candidates.length - 1] : null
})

type PeriodState = 'start' | 'ongoing' | 'end' | 'none'

const periodState = computed<PeriodState>(() => {
  const cycle = coveringCycle.value
  if (!cycle) return 'none'
  if (cycle.startDate === date.value) return 'start'
  if (cycle.endDate === date.value) return 'end'
  return 'ongoing'
})

const periodOptions: { value: PeriodState; label: string }[] = [
  { value: 'start', label: '开始' },
  { value: 'ongoing', label: '持续中' },
  { value: 'end', label: '结束' },
  { value: 'none', label: '不在经期' },
]

async function setPeriodState(next: PeriodState): Promise<void> {
  if (next === periodState.value) return
  try {
    if (next === 'none') {
      if (coveringCycle.value) removePeriodOpen.value = true
      else ui.toast('这一天没有经期记录')
      return
    }
    if (next === 'start') {
      const changed = await store.startPeriod(date.value)
      ui.toast(changed ? '已记录经期开始' : '这一天已经在经期里了', changed ? 'success' : 'default')
      return
    }
    if (next === 'ongoing') {
      if (coveringCycle.value) {
        ui.toast('这一天已经在经期里了')
        return
      }
      const changed = await store.startPeriod(date.value)
      ui.toast(changed ? '已记为经期持续中' : '无法记录', changed ? 'success' : 'default')
      return
    }
    const changed = await store.endPeriod(date.value)
    ui.toast(changed ? '已记录经期结束' : '没有可以结束的经期记录', changed ? 'success' : 'default')
  } catch {
    ui.toast('状态没有保存上，请稍后再试', 'error')
  }
}

function toggleFlow(value: Flow): void {
  draft.value.flow = draft.value.flow === value ? undefined : value
}

function onPainInput(event: Event): void {
  const raw = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(raw)) return
  draft.value.pain = Math.min(4, Math.max(0, Math.round(raw))) as Pain
}

function toggleSymptom(id: SymptomId): void {
  draft.value.symptoms = draft.value.symptoms.includes(id)
    ? draft.value.symptoms.filter((item) => item !== id)
    : [...draft.value.symptoms, id]
}

function toggleMood(id: MoodId): void {
  draft.value.moods = draft.value.moods.includes(id)
    ? draft.value.moods.filter((item) => item !== id)
    : [...draft.value.moods, id]
}

function setDischarge(id: DischargeId): void {
  draft.value.discharge = draft.value.discharge === id ? undefined : id
}

function toggleMed(med: string): void {
  const meds = draft.value.meds ?? []
  draft.value.meds = meds.includes(med) ? meds.filter((item) => item !== med) : [...meds, med]
}

function setHadIntimacy(value: boolean): void {
  draft.value.intimacy = value
    ? { had: true, protected: draft.value.intimacy?.protected ?? null }
    : undefined
}

function setProtected(value: boolean): void {
  if (!draft.value.intimacy) draft.value.intimacy = { had: true, protected: value }
  else draft.value.intimacy.protected = value
}

function onTemperature(event: Event): void {
  const raw = (event.target as HTMLInputElement).value
  const value = Number.parseFloat(raw)
  draft.value.temperature = Number.isFinite(value) ? value : undefined
}

function onWeight(event: Event): void {
  const raw = (event.target as HTMLInputElement).value
  const value = Number.parseFloat(raw)
  draft.value.weight = Number.isFinite(value) ? value : undefined
}

const painEmoji = computed(() => PAIN_OPTIONS.find((o) => o.value === (draft.value.pain ?? 0))?.emoji ?? '😊')
const painText = computed(() =>
  draft.value.pain === undefined
    ? '还没记录'
    : PAIN_OPTIONS.find((o) => o.value === draft.value.pain)?.label ?? '',
)

function clean(log: DayLog) {
  return {
    flow: log.flow ?? null,
    pain: log.pain ?? null,
    symptoms: [...log.symptoms].sort(),
    moods: [...log.moods].sort(),
    discharge: log.discharge ?? null,
    temperature: log.temperature ?? null,
    weight: log.weight ?? null,
    intimacy: log.intimacy?.had ? { had: true, protected: log.intimacy.protected ?? null } : null,
    meds: [...(log.meds ?? [])].sort(),
    note: log.note?.trim() || null,
  }
}

const dirty = computed(() => {
  const base = existingLog.value ?? emptyDayLog(date.value)
  return JSON.stringify(clean(draft.value)) !== JSON.stringify(clean(base))
})

const noteLength = computed(() => draft.value.note?.length ?? 0)

async function save(): Promise<void> {
  if (saving.value) return
  const temperature = draft.value.temperature
  if (temperature !== undefined && (temperature < 34 || temperature > 42)) {
    ui.toast('基础体温一般在 34–42℃ 之间，检查一下？', 'error')
    return
  }
  const weight = draft.value.weight
  if (weight !== undefined && (weight < 25 || weight > 250)) {
    ui.toast('体重填得有点不寻常，检查一下？', 'error')
    return
  }
  saving.value = true
  try {
    const cleaned: DayLog = {
      ...draft.value,
      id: date.value,
      date: date.value,
      note: draft.value.note?.trim().slice(0, 200) || undefined,
      meds: draft.value.meds?.length ? draft.value.meds : undefined,
      intimacy: draft.value.intimacy?.had ? draft.value.intimacy : undefined,
    }
    if (!logHasContent(cleaned)) {
      if (existingContent.value) {
        await store.deleteLog(date.value)
        ui.toast('这天的记录已清空')
      } else {
        ui.toast('先选一项想记录的内容吧')
      }
      return
    }
    await store.saveLog(cleaned)
    ui.toast(existingContent.value ? '记录已更新' : '记录好啦', 'success')
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : '保存失败，请稍后再试', 'error')
  } finally {
    saving.value = false
  }
}

async function deleteLog(): Promise<void> {
  try {
    await store.deleteLog(date.value)
    removeLogOpen.value = false
    ui.toast('已删除这一天的记录')
  } catch {
    ui.toast('删除失败，请稍后再试', 'error')
  }
}

async function removePeriodDay(): Promise<void> {
  try {
    const changed = await store.removePeriodDate(date.value)
    removePeriodOpen.value = false
    ui.toast(changed ? '已从经期记录中移除这一天' : '这一天没有经期记录', changed ? 'success' : 'default')
  } catch {
    ui.toast('操作失败，请稍后再试', 'error')
  }
}

function goDate(delta: number): void {
  const next = addDays(date.value, delta)
  if (next > store.today) return
  router.push(`/record/${next}`)
}

function applyPickedDate(): void {
  if (!isValidISO(dateInput.value)) {
    ui.toast('请选择一个有效日期', 'error')
    return
  }
  if (dateInput.value > store.today) {
    ui.toast('不能记录未来的日期', 'error')
    return
  }
  pickerOpen.value = false
  router.push(`/record/${dateInput.value}`)
}

function discardAndLeave(): void {
  allowLeave.value = true
  leaveOpen.value = false
  if (pendingPath) router.push(pendingPath)
}

async function saveAndLeave(): Promise<void> {
  await save()
  if (!dirty.value) {
    allowLeave.value = true
    leaveOpen.value = false
    if (pendingPath) router.push(pendingPath)
  }
}

onBeforeRouteLeave((to) => {
  if (allowLeave.value || !dirty.value || saving.value) return true
  pendingPath = to.fullPath
  leaveOpen.value = true
  return false
})
</script>

<template>
  <div class="page record">
    <header class="record__head">
      <div class="record__date-nav">
        <button class="icon-btn" type="button" aria-label="前一天" @click="goDate(-1)">
          <AppIcon name="chevron-left" :size="18" />
        </button>
        <button
          class="record__date"
          type="button"
          :aria-label="`选择日期，当前 ${formatCNFull(date)}`"
          @click="pickerOpen = true"
        >
          <span class="eyebrow">{{ formatCNFull(date).slice(0, 4) }} · {{ formatShortWeekday(date) }}</span>
          <strong>{{ formatCN(date) }}<span v-if="isToday"> · 今天</span></strong>
        </button>
        <button
          class="icon-btn"
          type="button"
          aria-label="后一天"
          :disabled="date >= store.today"
          @click="goDate(1)"
        >
          <AppIcon name="chevron-right" :size="18" />
        </button>
      </div>
      <h1>{{ isToday ? '记录今天' : `补记 ${formatCN(date)}` }}</h1>
      <p class="muted">{{ subtitle }}</p>
    </header>

    <section>
      <p class="field-label">经期状态</p>
      <div class="chip-row">
        <button
          v-for="option in periodOptions"
          :key="option.value"
          type="button"
          class="chip"
          :class="{ 'chip--on': periodState === option.value }"
          :aria-pressed="periodState === option.value"
          @click="setPeriodState(option.value)"
        >
          <span v-if="periodState === option.value" class="chip__dot" aria-hidden="true" />
          {{ option.label }}
        </button>
      </div>
      <p class="tiny record__hint">
        {{
          periodState === 'none'
            ? '选择「开始」会自动记录经期第一天，并更新预测。'
            : periodState === 'start'
              ? '这是本次经期的第一天。'
              : periodState === 'end'
                ? '这是本次经期的最后一天。'
                : '本次经期还在持续，结束那天记得点「结束」。'
        }}
      </p>
    </section>

    <section>
      <p class="field-label">经量</p>
      <div class="chip-row">
        <button
          v-for="option in FLOW_OPTIONS"
          :key="option.value"
          type="button"
          class="chip"
          :class="{ 'chip--on': draft.flow === option.value }"
          :aria-pressed="draft.flow === option.value"
          @click="toggleFlow(option.value)"
        >
          <AppIcon name="droplet" :size="14" />
          {{ option.label }}
        </button>
      </div>
    </section>

    <section class="card pain-card">
      <div class="pain-card__head">
        <p class="field-label pain-card__label">痛经程度</p>
        <span class="pain-card__status" aria-hidden="true">{{ painEmoji }} {{ painText }}</span>
      </div>
      <input
        class="pain-slider"
        type="range"
        min="0"
        max="4"
        step="1"
        :value="draft.pain ?? 0"
        aria-label="痛经程度，0 为无痛，4 为剧烈"
        @input="onPainInput"
      />
      <div class="pain-scale" aria-hidden="true">
        <span v-for="option in PAIN_OPTIONS" :key="option.value" :class="{ 'pain-scale__on': draft.pain === option.value }">
          <em>{{ option.emoji }}</em>
          <small>{{ option.label }}</small>
        </span>
      </div>
    </section>

    <section>
      <p class="field-label">症状 <span class="tiny">可多选</span></p>
      <div class="chip-row">
        <button
          v-for="symptom in SYMPTOM_OPTIONS"
          :key="symptom.id"
          type="button"
          class="chip"
          :class="{ 'chip--on': draft.symptoms.includes(symptom.id) }"
          :aria-pressed="draft.symptoms.includes(symptom.id)"
          @click="toggleSymptom(symptom.id)"
        >
          {{ symptom.label }}
        </button>
      </div>
    </section>

    <section>
      <p class="field-label">心情 <span class="tiny">可多选</span></p>
      <div class="chip-row">
        <button
          v-for="mood in MOOD_OPTIONS"
          :key="mood.id"
          type="button"
          class="chip chip--lav"
          :class="{ 'chip--on': draft.moods.includes(mood.id) }"
          :aria-pressed="draft.moods.includes(mood.id)"
          @click="toggleMood(mood.id)"
        >
          <span aria-hidden="true">{{ mood.emoji }}</span>
          {{ mood.label }}
        </button>
      </div>
    </section>

    <section class="more">
      <button
        class="more__toggle"
        type="button"
        :aria-expanded="moreOpen"
        @click="moreOpen = !moreOpen"
      >
        <span class="grow">
          <strong>更多记录</strong>
          <span class="tiny">白带、体温、体重、同房、用药、备注</span>
        </span>
        <AppIcon name="chevron-down" :size="18" class="more__chevron" :class="{ 'more__chevron--open': moreOpen }" />
      </button>

      <div v-if="moreOpen" class="more__body card">
        <div>
          <p class="field-label">白带状态</p>
          <div class="chip-row">
            <button
              v-for="option in DISCHARGE_OPTIONS"
              :key="option.id"
              type="button"
              class="chip chip--sm"
              :class="{ 'chip--on': draft.discharge === option.id }"
              @click="setDischarge(option.id)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="grid-2">
          <label class="mini-field">
            <span class="field-label">基础体温</span>
            <span class="input-with-unit">
              <input
                class="input"
                type="number"
                inputmode="decimal"
                step="0.1"
                min="34"
                max="42"
                placeholder="36.5"
                :value="draft.temperature ?? ''"
                @input="onTemperature"
              />
              <span>℃</span>
            </span>
          </label>
          <label class="mini-field">
            <span class="field-label">体重</span>
            <span class="input-with-unit">
              <input
                class="input"
                type="number"
                inputmode="decimal"
                step="0.1"
                min="25"
                max="250"
                placeholder="52.0"
                :value="draft.weight ?? ''"
                @input="onWeight"
              />
              <span>kg</span>
            </span>
          </label>
        </div>

        <div>
          <p class="field-label">同房记录</p>
          <div class="chip-row">
            <button
              type="button"
              class="chip chip--sm"
              :class="{ 'chip--on': draft.intimacy?.had }"
              @click="setHadIntimacy(!draft.intimacy?.had)"
            >
              {{ draft.intimacy?.had ? '有' : '无' }}
            </button>
            <template v-if="draft.intimacy?.had">
              <span class="tiny more__inline-label">避孕</span>
              <button
                type="button"
                class="chip chip--sm"
                :class="{ 'chip--on': draft.intimacy.protected === true }"
                @click="setProtected(true)"
              >
                有
              </button>
              <button
                type="button"
                class="chip chip--sm"
                :class="{ 'chip--on': draft.intimacy.protected === false }"
                @click="setProtected(false)"
              >
                无
              </button>
              <button
                type="button"
                class="chip chip--sm"
                :class="{ 'chip--on': draft.intimacy.protected === null }"
                @click="draft.intimacy.protected = null"
              >
                不记录
              </button>
            </template>
          </div>
        </div>

        <div>
          <p class="field-label">用药</p>
          <div class="chip-row">
            <button
              v-for="med in MED_OPTIONS"
              :key="med"
              type="button"
              class="chip chip--sm"
              :class="{ 'chip--on': draft.meds?.includes(med) }"
              @click="toggleMed(med)"
            >
              {{ med }}
            </button>
          </div>
        </div>

        <label class="mini-field">
          <span class="field-label">备注 <span class="tiny">{{ noteLength }}/200</span></span>
          <textarea
            v-model="draft.note"
            class="textarea"
            maxlength="200"
            placeholder="今天有什么想记下来的？"
          />
        </label>
      </div>
    </section>

    <div ref="saveSection" class="record__save">
      <button class="btn" type="button" :disabled="saving" @click="save">
        <AppIcon v-if="!dirty && existingContent" name="check" :size="18" />
        {{ saving ? '保存中…' : dirty ? (existingContent ? '保存修改' : '保存记录') : existingContent ? '已保存' : '保存记录' }}
      </button>
      <button
        v-if="existingContent"
        class="btn btn--text record__delete"
        type="button"
        @click="removeLogOpen = true"
      >
        删除这天的记录
      </button>
    </div>

    <Teleport v-if="frameTarget && dirty && !saveSectionVisible" :to="frameTarget">
      <button class="record-fab" type="button" aria-label="保存" @click="save">
        <AppIcon name="check" :size="22" />
      </button>
    </Teleport>

    <BottomSheet v-model:open="pickerOpen" title="选择日期" subtitle="可以补记过去的日子，不能记录未来">
      <div>
        <input v-model="dateInput" class="input" type="date" :max="store.today" aria-label="记录日期" />
        <div class="chip-row picker-quick">
          <button class="chip chip--sm" type="button" @click="dateInput = store.today">今天</button>
          <button class="chip chip--sm" type="button" @click="dateInput = addDays(store.today, -1)">昨天</button>
          <button class="chip chip--sm" type="button" @click="dateInput = addDays(store.today, -2)">前天</button>
        </div>
        <p class="tiny">今天是 {{ formatCNFull(store.today) }}（{{ formatShortWeekday(store.today) }}）</p>
      </div>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="pickerOpen = false">取消</button>
        <button class="btn" type="button" @click="applyPickedDate">跳转到这一天</button>
      </template>
    </BottomSheet>

    <BottomSheet
      v-model:open="removeLogOpen"
      title="删除这天的记录？"
      subtitle="经量、痛经、心情等都会删除，但经期日期不受影响。"
    >
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="removeLogOpen = false">取消</button>
        <button class="btn btn--danger" type="button" @click="deleteLog">删除</button>
      </template>
    </BottomSheet>

    <BottomSheet
      v-model:open="removePeriodOpen"
      title="这天不是经期？"
      :subtitle="`${formatCN(date)} 会从经期记录中移除，预测会重新计算。`"
    >
      <p class="pill-note">
        <AppIcon name="info" :size="16" />
        <span>这只是移除经期标记，当天的经量、心情等记录会保留。</span>
      </p>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="removePeriodOpen = false">取消</button>
        <button class="btn" type="button" @click="removePeriodDay">确认移除</button>
      </template>
    </BottomSheet>

    <BottomSheet v-model:open="leaveOpen" title="还没保存哦" subtitle="要保存这次的记录吗？">
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="discardAndLeave">不保存</button>
        <button class="btn" type="button" @click="saveAndLeave">保存并离开</button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.record {
  gap: 18px;
  padding-top: calc(22px + env(safe-area-inset-top));
  padding-bottom: calc(32px + env(safe-area-inset-bottom));
}

.record__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.record__date-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 2px;
}

.record__date {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  border: 0;
  background: transparent;
  padding: 4px 8px;
  border-radius: 14px;
  color: var(--text);
}

.record__date:active {
  background: var(--bg-soft);
}

.record__date strong {
  font-size: 1rem;
}

.record__hint {
  margin-top: 8px;
}

.record h1 {
  margin-top: 2px;
}

.pain-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
}

.pain-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pain-card__label {
  margin: 0;
}

.pain-card__status {
  font-size: 0.8125rem;
  color: var(--text-2);
}

.pain-slider {
  width: 100%;
  appearance: none;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--rose-soft), var(--rose), var(--rose-strong));
  outline: none;
  margin: 6px 0;
}

.pain-slider::-webkit-slider-thumb {
  appearance: none;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--card);
  border: 3px solid var(--rose-strong);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  cursor: pointer;
}

.pain-slider::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--card);
  border: 3px solid var(--rose-strong);
  cursor: pointer;
}

.pain-scale {
  display: flex;
  justify-content: space-between;
  gap: 2px;
}

.pain-scale span {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  opacity: 0.45;
  transition: opacity 0.18s;
}

.pain-scale span.pain-scale__on {
  opacity: 1;
}

.pain-scale em {
  font-style: normal;
  font-size: 1.125rem;
}

.pain-scale small {
  font-size: 0.625rem;
  color: var(--text-2);
}

.more {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.more__toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  border: 1px dashed var(--rose-line);
  border-radius: 18px;
  background: transparent;
  color: var(--text);
  text-align: left;
}

.more__toggle strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 1px;
}

.more__chevron {
  color: var(--text-2);
  transition: transform 0.22s var(--ease-soft);
  flex: none;
}

.more__chevron--open {
  transform: rotate(180deg);
}

.more__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.more__inline-label {
  margin-left: 4px;
}

.mini-field {
  display: flex;
  flex-direction: column;
}

.input-with-unit {
  position: relative;
  display: flex;
  align-items: center;
}

.input-with-unit .input {
  padding-right: 32px;
}

.input-with-unit > span {
  position: absolute;
  right: 12px;
  font-size: 0.75rem;
  color: var(--text-3);
}

.record__delete {
  align-self: center;
  color: var(--danger);
}

.record__save {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 4px;
}

.record-fab {
  position: absolute;
  right: 18px;
  bottom: calc(80px + env(safe-area-inset-bottom));
  z-index: 26;
  width: 52px;
  height: 52px;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--rose-strong);
  color: #fff;
  box-shadow: 0 12px 26px color-mix(in srgb, var(--rose-strong) 36%, transparent);
  animation: fadeUp 0.24s var(--ease-soft) both;
}

html[data-theme='night'] .record-fab {
  color: #2a0d17;
}

.record-fab:active {
  transform: scale(0.94);
}

.picker-quick {
  margin-top: 10px;
  margin-bottom: 6px;
}
</style>
