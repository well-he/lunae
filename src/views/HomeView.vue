<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import CycleRing from '@/components/home/CycleRing.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { useInstallPrompt } from '@/composables/useInstallPrompt'
import { FLOW_OPTIONS, MOOD_OPTIONS, SYMPTOM_OPTIONS } from '@/domain/options'
import type { Flow, SymptomId } from '@/domain/types'
import { addDays, formatCN, formatShortWeekday, humanCountdown, isValidISO } from '@/lib/date'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()
const { installed, promptInstall } = useInstallPrompt()

const dateLabel = computed(() => `${formatCN(store.today)} ${formatShortWeekday(store.today)}`)
const prediction = computed(() => store.prediction)

const nextLabel = computed(() => {
  const p = prediction.value
  if (!p.nextStart) return '—'
  if (p.irregular && p.nextStartMin && p.nextStartMax) {
    return `${formatCN(p.nextStartMin)}–${formatCN(p.nextStartMax)}`
  }
  return formatCN(p.nextStart)
})
const nextHint = computed(() => {
  const p = prediction.value
  if (!p.nextStart) return '记录后自动推算'
  if (p.daysLate > 0) return `已推迟 ${p.daysLate} 天`
  if (p.daysUntilNext === 0) return '预计就是今天'
  if (p.irregular) return `预测区间 · 还有 ${p.daysUntilNext} 天`
  if (p.basis === 'default') return `还有 ${p.daysUntilNext} 天 · 估算`
  return `还有 ${p.daysUntilNext} 天`
})

const ovulationLabel = computed(() =>
  prediction.value.ovulation ? formatCN(prediction.value.ovulation) : '—',
)
const ovulationHint = computed(() => {
  const p = prediction.value
  if (!p.ovulation) return '记录后自动推算'
  if (p.ovulation === store.today) return '就是今天'
  if (p.phase === 'fertile') return `易孕期中 · ${humanCountdown(p.ovulation, store.today)}`
  return humanCountdown(p.ovulation, store.today)
})

const primaryLabel = computed(() => {
  if (prediction.value.basis === 'none') return '记录经期开始'
  return prediction.value.isOnPeriod ? '经期结束了' : '大姨妈来了'
})

const quickMoods = MOOD_OPTIONS.filter((mood) =>
  ['happy', 'calm', 'irritable', 'low'].includes(mood.id),
)
const todayMoods = computed(() => store.todayLog?.moods ?? [])

const reminders = computed(() => store.reminders)
const visibleReminders = computed(() => reminders.value.slice(0, 2))
const hasMoreReminders = computed(() => reminders.value.length > 2)
const remindersOpen = ref(false)

const checkinOpen = ref(false)
const checkinMode = ref<'start' | 'end'>('start')
const checkinDate = ref(store.today)
const customDate = ref(false)
const checking = ref(false)

const quickOpen = ref(false)
const quickDate = ref(store.today)
const quickFlow = ref<Flow | null>(null)
const quickSymptoms = ref<SymptomId[]>([])
const quickSaving = ref(false)

const yesterday = computed(() => addDays(store.today, -1))

const endDefaultDate = computed(() => {
  const cycle = prediction.value.ongoingCycle
  if (!cycle) return store.today
  return yesterday.value >= cycle.startDate ? yesterday.value : cycle.startDate
})

function openCheckin(): void {
  checkinMode.value = prediction.value.isOnPeriod ? 'end' : 'start'
  checkinDate.value = checkinMode.value === 'end' ? endDefaultDate.value : store.today
  customDate.value = false
  checkinOpen.value = true
}

async function confirmCheckin(): Promise<void> {
  if (checking.value) return
  if (!isValidISO(checkinDate.value) || checkinDate.value > store.today) {
    ui.toast('请选择一个不晚于今天的日期', 'error')
    return
  }
  checking.value = true
  try {
    if (checkinMode.value === 'start') {
      const changed = await store.startPeriod(checkinDate.value)
      checkinOpen.value = false
      if (!changed) {
        ui.toast('这一天已经在经期记录里啦')
        return
      }
      quickDate.value = checkinDate.value
      quickFlow.value = null
      quickSymptoms.value = []
      quickOpen.value = true
      ui.toast('已记录经期开始', 'success')
    } else {
      const changed = await store.endPeriod(checkinDate.value)
      checkinOpen.value = false
      ui.toast(
        changed ? '已记录经期结束，预测已更新' : '没有找到可以结束的经期记录',
        changed ? 'success' : 'default',
      )
    }
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : '保存失败，请稍后再试', 'error')
  } finally {
    checking.value = false
  }
}

function toggleQuickSymptom(symptom: SymptomId): void {
  quickSymptoms.value = quickSymptoms.value.includes(symptom)
    ? quickSymptoms.value.filter((item) => item !== symptom)
    : [...quickSymptoms.value, symptom]
}

function pickFlow(flow: Flow): void {
  quickFlow.value = quickFlow.value === flow ? null : flow
}

async function saveQuickLog(): Promise<void> {
  if (quickSaving.value) return
  quickSaving.value = true
  try {
    if (quickFlow.value !== null || quickSymptoms.value.length) {
      await store.updateLog(quickDate.value, {
        flow: quickFlow.value ?? undefined,
        symptoms: quickSymptoms.value,
      })
      ui.toast('记录好啦', 'success')
    }
    quickOpen.value = false
  } catch {
    ui.toast('保存失败，请稍后再试', 'error')
  } finally {
    quickSaving.value = false
  }
}

async function toggleMood(mood: (typeof MOOD_OPTIONS)[number]['id']): Promise<void> {
  try {
    await store.setTodayMood(mood)
  } catch {
    ui.toast('这个心情没保存上，再试一次吧', 'error')
  }
}

function goReminder(to?: string): void {
  if (to) router.push(to)
}

const installOpen = ref(false)
const iosHint = computed(() => {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
})

async function startInstall(): Promise<void> {
  if (installed.value) return
  const result = await promptInstall()
  if (result === 'accepted') ui.toast('安装好啦，可以从桌面打开月月', 'success')
  else if (result === 'manual') installOpen.value = true
}

function dismissInstall(): void {
  ui.dismissInstallBanner()
}
</script>

<template>
  <div class="page home">
    <header class="home__head">
      <p class="eyebrow">{{ dateLabel }}</p>
      <h1>今天感觉怎么样？</h1>
    </header>

    <section v-if="visibleReminders.length" class="reminders" aria-label="提醒">
      <button
        v-for="reminder in visibleReminders"
        :key="reminder.id"
        type="button"
        class="reminder"
        :class="`reminder--${reminder.tone}`"
        @click="goReminder(reminder.actionTo)"
      >
        <span class="reminder__icon"><AppIcon :name="reminder.icon" :size="18" /></span>
        <span class="grow reminder__text">
          <strong>{{ reminder.title }}</strong>
          <span>{{ reminder.body }}</span>
        </span>
        <AppIcon v-if="reminder.actionTo" name="chevron-right" :size="16" class="reminder__arrow" />
      </button>
      <button
        v-if="hasMoreReminders"
        type="button"
        class="btn--text reminders__more"
        @click="remindersOpen = true"
      >
        还有 {{ reminders.length - 2 }} 条提醒
      </button>
    </section>

    <section class="ring-wrap anim-in">
      <CycleRing :prediction="prediction" />
    </section>

    <div class="grid-2">
      <div class="card pred">
        <p class="muted pred__label">下次经期</p>
        <p class="pred__date num" :class="{ 'pred__date--range': prediction.irregular }">{{ nextLabel }}</p>
        <p class="tiny">{{ nextHint }}</p>
      </div>
      <div class="card pred">
        <p class="muted pred__label">排卵日</p>
        <p class="pred__date num">{{ ovulationLabel }}</p>
        <p class="tiny">{{ ovulationHint }}</p>
      </div>
    </div>

    <div v-if="prediction.fertileStart && prediction.fertileEnd" class="fertile-strip">
      <span class="badge badge--lav">易孕期</span>
      <span class="tiny">{{ formatCN(prediction.fertileStart) }} – {{ formatCN(prediction.fertileEnd) }}</span>
      <span class="tiny fertile-strip__note">预测仅供参考</span>
    </div>

    <div class="home__actions">
      <button class="btn" type="button" @click="openCheckin">{{ primaryLabel }}</button>
      <div class="home__quick">
        <RouterLink to="/record" class="quick-link">
          <AppIcon name="edit" :size="15" />记录今天
        </RouterLink>
        <span class="quick-dot" aria-hidden="true" />
        <RouterLink to="/calendar" class="quick-link">
          <AppIcon name="calendar-plus" :size="15" />补记经期
        </RouterLink>
      </div>
    </div>

    <section class="mood">
      <p class="section-label">今日心情</p>
      <div class="chip-row">
        <button
          v-for="mood in quickMoods"
          :key="mood.id"
          type="button"
          class="chip chip--sm"
          :class="{ 'chip--on': todayMoods.includes(mood.id) }"
          :aria-pressed="todayMoods.includes(mood.id)"
          @click="toggleMood(mood.id)"
        >
          <span aria-hidden="true">{{ mood.emoji }}</span>{{ mood.label }}
        </button>
      </div>
    </section>

    <section class="card tip">
      <p class="tip__tag">{{ store.tip.tag }}</p>
      <h3 class="tip__title">{{ store.tip.title }}</h3>
      <p class="tip__body">{{ store.tip.body }}</p>
    </section>

    <RouterLink to="/discover" class="card discover">
      <span class="discover__icon"><AppIcon name="book" :size="20" /></span>
      <span class="grow">
        <strong>了解你的身体</strong>
        <span class="tiny">经期护理、饮食建议，以及什么时候该去看医生</span>
      </span>
      <AppIcon name="chevron-right" :size="17" />
    </RouterLink>

    <section v-if="!installed && !ui.installBannerDismissed" class="install">
      <span class="install__icon"><AppIcon name="install" :size="18" /></span>
      <div class="grow">
        <strong>添加到主屏幕</strong>
        <p class="tiny">像 App 一样打开，离线也能记录</p>
      </div>
      <button class="btn btn--xs" type="button" @click="startInstall">安装</button>
      <button class="icon-btn install__close" type="button" aria-label="不再提示" @click="dismissInstall">
        <AppIcon name="close" :size="14" />
      </button>
    </section>

    <p class="tiny home__disclaimer">预测仅供参考，不能作为避孕依据。</p>

    <BottomSheet
      v-model:open="checkinOpen"
      :title="checkinMode === 'start' ? '大姨妈来了？' : '经期结束了？'"
      :subtitle="
        checkinMode === 'start'
          ? '记录后会自动推算下次经期和排卵日'
          : '默认把昨天记为最后一天；如果今天才干净，可以选今天'
      "
    >
      <div>
        <p class="field-label">日期</p>
        <div class="chip-row">
          <button
            type="button"
            class="chip chip--sm"
            :class="{ 'chip--on': checkinDate === store.today }"
            @click="checkinDate = store.today; customDate = false"
          >
            今天
          </button>
          <button
            type="button"
            class="chip chip--sm"
            :class="{ 'chip--on': checkinDate === yesterday }"
            @click="checkinDate = yesterday; customDate = false"
          >
            昨天
          </button>
          <button
            type="button"
            class="chip chip--sm"
            :class="{ 'chip--on': customDate }"
            @click="customDate = !customDate"
          >
            选择日期
          </button>
        </div>
        <input
          v-if="customDate"
          v-model="checkinDate"
          class="input checkin__input"
          type="date"
          :max="store.today"
          aria-label="选择日期"
        />
      </div>
      <p class="pill-note">
        <AppIcon name="info" :size="16" class="pill-note__icon" />
        <span>
          {{
            checkinMode === 'start'
              ? '如果只是想补记过去某次经期，也可以在日历里连续选择几天。'
              : '结束日期会用于计算经期天数，影响之后更准确的预测。'
          }}
        </span>
      </p>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="checkinOpen = false">再想想</button>
        <button class="btn" type="button" :disabled="checking" @click="confirmCheckin">
          {{ checkinMode === 'start' ? '记录经期开始' : '记录经期结束' }}
        </button>
      </template>
    </BottomSheet>

    <BottomSheet
      v-model:open="quickOpen"
      title="顺手记一下"
      :subtitle="`${formatCN(quickDate)} · 经量和感受，10 秒就够`"
    >
      <div>
        <p class="field-label">经量</p>
        <div class="chip-row">
          <button
            v-for="option in FLOW_OPTIONS"
            :key="option.value"
            type="button"
            class="chip chip--sm"
            :class="{ 'chip--on': quickFlow === option.value }"
            @click="pickFlow(option.value)"
          >
            <AppIcon name="droplet" :size="13" />{{ option.label }}
          </button>
        </div>
      </div>
      <div>
        <p class="field-label">症状 <span class="tiny">可跳过</span></p>
        <div class="chip-row">
          <button
            v-for="symptom in SYMPTOM_OPTIONS.slice(0, 8)"
            :key="symptom.id"
            type="button"
            class="chip chip--sm"
            :class="{ 'chip--on': quickSymptoms.includes(symptom.id) }"
            @click="toggleQuickSymptom(symptom.id)"
          >
            {{ symptom.label }}
          </button>
        </div>
      </div>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="quickOpen = false">跳过</button>
        <button class="btn" type="button" :disabled="quickSaving" @click="saveQuickLog">保存</button>
      </template>
    </BottomSheet>

    <BottomSheet v-model:open="remindersOpen" title="提醒" subtitle="打开月月时在这里看到，不会打扰你">
      <div v-for="reminder in reminders" :key="reminder.id" class="reminder reminder--sheet">
        <span class="reminder__icon"><AppIcon :name="reminder.icon" :size="18" /></span>
        <div class="grow">
          <strong>{{ reminder.title }}</strong>
          <p class="tiny">{{ reminder.body }}</p>
        </div>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="remindersOpen = false">知道啦</button>
      </template>
    </BottomSheet>

    <BottomSheet
      v-model:open="installOpen"
      title="把月月放到主屏幕"
      subtitle="之后可以像 App 一样打开，记录不会丢"
    >
      <div class="install-steps">
        <div v-if="iosHint" class="install-step">
          <span class="install-step__num">1</span>
          <p>点击浏览器的「分享」按钮</p>
        </div>
        <div v-if="iosHint" class="install-step">
          <span class="install-step__num">2</span>
          <p>选择「添加到主屏幕」，再点右上角「添加」</p>
        </div>
        <template v-else>
          <div class="install-step">
            <span class="install-step__num">1</span>
            <p>点击浏览器菜单（通常是右上角三个点）</p>
          </div>
          <div class="install-step">
            <span class="install-step__num">2</span>
            <p>选择「安装应用」或「添加到主屏幕」</p>
          </div>
        </template>
        <p class="pill-note">
          <AppIcon name="lock" :size="16" />
          <span>安装后数据仍然只保存在这台设备上，不会上传。</span>
        </p>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="installOpen = false">好的</button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.home {
  gap: 18px;
}

.home__head h1 {
  margin-top: 2px;
}

.reminders {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reminder {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  border: 0;
  border-radius: 18px;
  background: var(--card);
  box-shadow: var(--shadow-soft);
  color: var(--text);
  text-align: left;
  font: inherit;
}

.reminder--rose {
  background: var(--rose-soft);
}

.reminder--lavender {
  background: var(--lav-soft);
}

.reminder--milk {
  background: var(--milk-soft);
}

.reminder__icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 12px;
  background: color-mix(in srgb, var(--card) 70%, transparent);
  color: var(--rose-deep);
}

.reminder__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: var(--text-2);
}

.reminder__text strong {
  font-size: 0.875rem;
  color: var(--text);
}

.reminder__arrow {
  flex: none;
  margin-top: 7px;
  color: var(--text-2);
}

.reminder--sheet {
  padding: 12px 0;
  background: transparent;
  box-shadow: none;
  border-bottom: 1px solid var(--line);
  border-radius: 0;
}

.reminders__more {
  align-self: flex-start;
  padding: 2px 4px;
}

.ring-wrap {
  padding: 2px 0 4px;
}

.pred {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pred__label {
  font-size: 0.75rem;
}

.pred__date {
  font-size: 1.25rem;
  font-weight: 700;
}

.pred__date--range {
  font-size: 0.9375rem;
  line-height: 1.5;
}

.fertile-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px;
  color: var(--text-2);
}

.fertile-strip__note {
  margin-left: auto;
}

.home__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.home__quick {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.quick-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px;
  color: var(--text-2);
  font-size: 0.8125rem;
}

.quick-link:active {
  opacity: 0.7;
}

.quick-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--line-strong);
}

.mood .chip-row {
  gap: 8px;
}

.tip {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--rose-soft);
  box-shadow: none;
}

.tip__tag {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--rose-deep);
  text-transform: uppercase;
}

.tip__title {
  font-size: 0.9375rem;
  color: var(--text);
}

.tip__body {
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--text-2);
}

.discover {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  color: var(--text);
}

.discover strong {
  display: block;
  margin-bottom: 1px;
  font-size: 0.9375rem;
}

.discover__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 14px;
  background: var(--lav-soft);
  color: var(--lav-deep);
}

.install {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px dashed var(--rose-line);
  border-radius: 18px;
  background: color-mix(in srgb, var(--card) 60%, transparent);
}

.install__icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 12px;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.install strong {
  font-size: 0.875rem;
}

.install__close {
  width: 28px;
  height: 28px;
  background: transparent;
  box-shadow: none;
  color: var(--text-3);
}

.home__disclaimer {
  text-align: center;
  padding-bottom: 4px;
}

.checkin__input {
  margin-top: 10px;
}

.install-steps {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.install-step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.875rem;
  color: var(--text-2);
}

.install-step__num {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: none;
  border-radius: 50%;
  background: var(--rose-soft);
  color: var(--rose-deep);
  font-size: 0.75rem;
  font-weight: 700;
}
</style>
