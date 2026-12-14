<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue'
import StepperField from '@/components/ui/StepperField.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { useInstallPrompt } from '@/composables/useInstallPrompt'
import { GOAL_LABEL, GOAL_OPTIONS, THEME_OPTIONS } from '@/domain/options'
import { downloadIcs, icsPreview } from '@/data/ics'
import { downloadLogsCsv } from '@/data/backup'
import { formatCN, formatTimestamp } from '@/lib/date'
import { APP_VERSION } from '@/lib/appInfo'
import type { DarkModePref, Goal, ReminderSettings, ThemeId } from '@/domain/types'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()
const { installed, promptInstall } = useInstallPrompt()

const settings = computed(() => store.settings)
const themeLabel = computed(
  () => THEME_OPTIONS.find((theme) => theme.id === settings.value.theme)?.label ?? '樱花粉',
)
const nextLabel = computed(() =>
  store.prediction.nextStart ? formatCN(store.prediction.nextStart) : '待记录',
)
const backupLabel = computed(() =>
  settings.value.lastBackupAt ? formatTimestamp(settings.value.lastBackupAt).slice(0, 10) : '未备份',
)

// ---------- 周期与外观 ----------
type NumberField = 'avgCycle' | 'periodLength' | 'lutealLength'

const NUMBER_META: Record<NumberField, { title: string; hint: string; min: number; max: number }> = {
  avgCycle: {
    title: '平均周期',
    hint: '两次经期第一天之间的天数。记录 3 个以上周期后，预测会自动改用你的实际数据。',
    min: 20,
    max: 45,
  },
  periodLength: {
    title: '经期天数',
    hint: '每次经期通常持续几天。补记经期结束日期后，也会根据你的实际数据自动调整。',
    min: 1,
    max: 15,
  },
  lutealLength: {
    title: '黄体期长度',
    hint: '排卵到下次经期之间的天数，多数人是 12–16 天。不确定的话保持 14 天就好。',
    min: 9,
    max: 18,
  },
}

const numberSheet = ref<NumberField | null>(null)
const numberDraft = ref(28)
const numberMeta = computed(() => (numberSheet.value ? NUMBER_META[numberSheet.value] : null))

function openNumber(field: NumberField): void {
  numberDraft.value = settings.value[field]
  numberSheet.value = field
}

async function saveNumber(): Promise<void> {
  if (!numberSheet.value) return
  const field = numberSheet.value
  try {
    await store.persistSettings({ [field]: numberDraft.value } as Partial<typeof settings.value>)
    numberSheet.value = null
    ui.toast('设置已更新', 'success')
  } catch {
    ui.toast('设置没有保存上，请稍后再试', 'error')
  }
}

const themeOpen = ref(false)
async function chooseTheme(theme: ThemeId): Promise<void> {
  try {
    await store.persistSettings({ theme })
    themeOpen.value = false
    ui.toast('主题已切换', 'success')
  } catch {
    ui.toast('主题没有保存上', 'error')
  }
}

const darkOpen = ref(false)
const DARK_OPTIONS: { id: DarkModePref; label: string; desc: string }[] = [
  { id: 'auto', label: '跟随系统', desc: '系统深色时自动切换' },
  { id: 'light', label: '浅色', desc: '始终使用浅色主题' },
  { id: 'dark', label: '深色', desc: '始终使用深夜模式' },
]
const darkLabel = computed(
  () => DARK_OPTIONS.find((option) => option.id === settings.value.darkMode)?.label ?? '跟随系统',
)
async function chooseDarkMode(mode: DarkModePref): Promise<void> {
  await store.persistSettings({ darkMode: mode })
  darkOpen.value = false
}

const fontOpen = ref(false)
const FONT_OPTIONS = [
  { value: 0.9, label: '小', desc: '更紧凑' },
  { value: 1, label: '标准', desc: '默认字号' },
  { value: 1.15, label: '大', desc: '更易阅读' },
]
const fontLabel = computed(
  () => FONT_OPTIONS.find((option) => option.value === settings.value.fontScale)?.label ?? '标准',
)
async function chooseFont(value: number): Promise<void> {
  await store.persistSettings({ fontScale: value })
  fontOpen.value = false
}

const goalOpen = ref(false)
async function chooseGoal(goal: Goal): Promise<void> {
  await store.persistSettings({ goal })
  goalOpen.value = false
  ui.toast('已更新使用目的', 'success')
}

// ---------- 提醒 ----------
type BoolReminder = 'periodSoon' | 'ovulation' | 'periodEnd' | 'dailyLog' | 'pill' | 'privacyMode'

async function toggleReminder(key: BoolReminder, value: boolean): Promise<void> {
  try {
    await store.updateReminders({ [key]: value } as Partial<ReminderSettings>)
  } catch {
    ui.toast('提醒设置没有保存上', 'error')
  }
}

type TimeField = 'dailyLogTime' | 'pillTime'
const timeSheet = ref<TimeField | null>(null)
const timeDraft = ref('21:00')
const timeMeta = computed(() =>
  timeSheet.value === 'dailyLogTime'
    ? { title: '每日记录提醒时间', desc: '选一个你通常会拿起手机的时间' }
    : { title: '服药提醒时间', desc: '按医嘱设置，导出日历后会每天提醒' },
)

function openTime(field: TimeField): void {
  timeDraft.value = settings.value.reminders[field]
  timeSheet.value = field
}

async function saveTime(): Promise<void> {
  if (!timeSheet.value) return
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeDraft.value)) {
    ui.toast('时间格式不对，再选一次吧', 'error')
    return
  }
  try {
    await store.updateReminders({ [timeSheet.value]: timeDraft.value } as Partial<ReminderSettings>)
    timeSheet.value = null
    ui.toast('提醒时间已更新', 'success')
  } catch {
    ui.toast('时间没有保存上', 'error')
  }
}

// ---------- 日历导出 ----------
const icsOpen = ref(false)
const icsItems = computed(() => icsPreview(store.prediction, settings.value))
const icsTitle = computed(() => (settings.value.reminders.privacyMode ? '小月提醒' : '经期预计开始'))

function exportIcs(): void {
  try {
    const filename = downloadIcs(store.prediction, settings.value)
    icsOpen.value = false
    ui.toast(`已生成 ${filename}，导入系统日历即可提醒`, 'success', 3600)
  } catch {
    ui.toast('日历文件生成失败，请稍后再试', 'error')
  }
}

// ---------- 数据 ----------
function exportCsv(): void {
  if (!store.logList.length) {
    ui.toast('还没有可导出的每日记录')
    return
  }
  const filename = downloadLogsCsv(store.logList)
  ui.toast(`已导出 ${filename}`, 'success', 3200)
}

const deleteOpen = ref(false)
const deleteAck = ref(false)
const deleting = ref(false)

function openDelete(): void {
  deleteAck.value = false
  deleteOpen.value = true
}

async function confirmDelete(): Promise<void> {
  if (!deleteAck.value || deleting.value) return
  deleting.value = true
  try {
    await store.wipeAll()
    deleteOpen.value = false
    ui.toast('已删除全部数据')
    await router.replace('/welcome')
  } catch {
    ui.toast('删除失败，请稍后再试', 'error')
  } finally {
    deleting.value = false
  }
}

// ---------- 安装 ----------
const installOpen = ref(false)
const iosHint = computed(
  () => typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent),
)

async function startInstall(): Promise<void> {
  if (installed.value) {
    ui.toast('已经安装到主屏幕啦')
    return
  }
  const result = await promptInstall()
  if (result === 'accepted') ui.toast('安装好啦，可以从桌面打开月月', 'success')
  else if (result === 'manual') installOpen.value = true
}
</script>

<template>
  <div class="page me">
    <header class="me__head">
      <div>
        <p class="eyebrow">无需注册登录</p>
        <h1>我的</h1>
      </div>
      <div class="me__shield" aria-hidden="true"><AppIcon name="shield" :size="22" /></div>
    </header>
    <p class="muted me__lead">数据用 AES-256 加密后只保存在这台设备上，不会上传服务器。</p>

    <section class="card profile">
      <div class="profile__avatar" aria-hidden="true"><AppIcon name="moon" :size="24" /></div>
      <div class="grow">
        <strong>月月，只属于你</strong>
        <p class="tiny">
          {{ store.cycles.length }} 个周期 · {{ store.stats.trackedDays }} 天记录 · 下次经期 {{ nextLabel }}
        </p>
      </div>
      <span class="badge">{{ GOAL_LABEL[settings.goal] }}</span>
    </section>

    <button
      v-if="!settings.lastBackupAt && store.hasData"
      class="backup-hint"
      type="button"
      @click="router.push('/settings/data')"
    >
      <AppIcon name="backup" :size="16" />
      <span class="grow">还没有备份过，建议现在导出一次本地备份</span>
      <AppIcon name="chevron-right" :size="15" />
    </button>

    <section class="group">
      <p class="section-label">周期与外观</p>
      <div class="list-card">
        <button class="list-row" type="button" @click="openNumber('avgCycle')">
          <span>平均周期</span>
          <span class="list-row__value">{{ settings.avgCycle }} 天<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="openNumber('periodLength')">
          <span>经期天数</span>
          <span class="list-row__value">{{ settings.periodLength }} 天<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="openNumber('lutealLength')">
          <span>黄体期长度</span>
          <span class="list-row__value">{{ settings.lutealLength }} 天<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="goalOpen = true">
          <span>使用目的</span>
          <span class="list-row__value">{{ GOAL_LABEL[settings.goal] }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="themeOpen = true">
          <span>主题皮肤</span>
          <span class="list-row__value">{{ themeLabel }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="darkOpen = true">
          <span>深色模式</span>
          <span class="list-row__value">{{ darkLabel }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="fontOpen = true">
          <span>字号</span>
          <span class="list-row__value">{{ fontLabel }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
      </div>
    </section>

    <section class="group">
      <p class="section-label">提醒</p>
      <div class="list-card">
        <div class="list-row">
          <span class="row-label">经期将至<span class="tiny">预测日前 1–3 天</span></span>
          <ToggleSwitch
            :model-value="settings.reminders.periodSoon"
            label="经期将至提醒"
            @update:model-value="toggleReminder('periodSoon', $event)"
          />
        </div>
        <div class="list-row">
          <span class="row-label">经期结束确认<span class="tiny">经期第 5 天后询问</span></span>
          <ToggleSwitch
            :model-value="settings.reminders.periodEnd"
            label="经期结束确认"
            @update:model-value="toggleReminder('periodEnd', $event)"
          />
        </div>
        <div class="list-row">
          <span class="row-label">排卵日提醒<span class="tiny">当天提醒，默认关闭</span></span>
          <ToggleSwitch
            :model-value="settings.reminders.ovulation"
            label="排卵日提醒"
            @update:model-value="toggleReminder('ovulation', $event)"
          />
        </div>
        <div class="list-row">
          <span class="row-label">每日记录提醒<span class="tiny">{{ settings.reminders.dailyLogTime }}，打开 App 时提示</span></span>
          <ToggleSwitch
            :model-value="settings.reminders.dailyLog"
            label="每日记录提醒"
            @update:model-value="toggleReminder('dailyLog', $event)"
          />
        </div>
        <button class="list-row" type="button" :disabled="!settings.reminders.dailyLog" @click="openTime('dailyLogTime')">
          <span :class="{ 'row-disabled': !settings.reminders.dailyLog }">提醒时间</span>
          <span class="list-row__value">{{ settings.reminders.dailyLogTime }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <div class="list-row">
          <span class="row-label">服药提醒<span class="tiny">每日定时，导入日历后生效</span></span>
          <ToggleSwitch
            :model-value="settings.reminders.pill"
            label="服药提醒"
            @update:model-value="toggleReminder('pill', $event)"
          />
        </div>
        <button class="list-row" type="button" :disabled="!settings.reminders.pill" @click="openTime('pillTime')">
          <span :class="{ 'row-disabled': !settings.reminders.pill }">服药时间</span>
          <span class="list-row__value">{{ settings.reminders.pillTime }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <div class="list-row">
          <span class="row-label">通知隐私模式<span class="tiny">导出的日历里显示「小月提醒」</span></span>
          <ToggleSwitch
            :model-value="settings.reminders.privacyMode"
            label="通知隐私模式"
            @update:model-value="toggleReminder('privacyMode', $event)"
          />
        </div>
        <button class="list-row" type="button" @click="icsOpen = true">
          <span class="row-label">同步提醒到系统日历<span class="tiny">生成 .ics，导入后由系统提醒</span></span>
          <span class="list-row__value">.ics<AppIcon name="chevron-right" :size="14" /></span>
        </button>
      </div>
      <p class="tiny group__note">站内提醒会在打开 App 时出现在首页，不需要服务器推送。</p>
    </section>

    <section class="group">
      <p class="section-label">数据管理</p>
      <div class="list-card">
        <button class="list-row" type="button" @click="router.push('/settings/data')">
          <span class="row-label">本地备份与恢复<span class="tiny">上次备份：{{ backupLabel }}</span></span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="router.push('/report')">
          <span class="row-label">健康报告<span class="tiny">打印或另存为 PDF，就医时出示</span></span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="exportCsv">
          <span>导出记录 CSV</span>
          <span class="list-row__value">.csv<AppIcon name="download" :size="14" /></span>
        </button>
        <button class="list-row list-row__danger" type="button" @click="openDelete">
          <span>删除全部数据</span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
      </div>
    </section>

    <section class="group">
      <p class="section-label">更多</p>
      <div class="list-card">
        <button class="list-row" type="button" @click="router.push('/feedback')">
          <span class="row-label">问题与建议反馈<span class="tiny">遇到异常或有想法？告诉我们</span></span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="router.push('/discover')">
          <span class="row-label">了解你的身体<span class="tiny">护理、饮食和什么时候该看医生</span></span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="router.push('/privacy')">
          <span>隐私与数据说明</span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="startInstall">
          <span>安装到主屏幕</span>
          <span class="list-row__value">{{ installed ? '已安装' : '安装' }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="router.push('/about')">
          <span>关于月月</span>
          <span class="list-row__value">v{{ APP_VERSION }}<AppIcon name="chevron-right" :size="14" /></span>
        </button>
      </div>
    </section>

    <footer class="me__footer">
      <p class="tiny">Lunae 月月 · 本地优先 · 无广告</p>
      <p class="tiny">预测仅供参考，不替代医生诊断。</p>
    </footer>

    <!-- 数字设置 -->
    <BottomSheet
      :open="numberSheet !== null"
      :title="numberMeta?.title ?? ''"
      :subtitle="numberMeta?.hint"
      @update:open="numberSheet = $event ? numberSheet : null"
    >
      <StepperField
        v-if="numberMeta"
        v-model="numberDraft"
        :min="numberMeta.min"
        :max="numberMeta.max"
        unit="天"
        :label="numberMeta.title"
      />
      <p class="pill-note">
        <AppIcon name="info" :size="16" />
        <span>记录越多，这里会越贴近你的真实节律。设置值只用于记录不足时的初始参考。</span>
      </p>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="numberSheet = null">取消</button>
        <button class="btn" type="button" @click="saveNumber">保存</button>
      </template>
    </BottomSheet>

    <!-- 主题皮肤 -->
    <BottomSheet v-model:open="themeOpen" title="主题皮肤" subtitle="选一个让你放松的颜色">
      <div class="theme-list">
        <button
          v-for="theme in THEME_OPTIONS"
          :key="theme.id"
          class="theme-option"
          :class="{ 'theme-option--active': settings.theme === theme.id }"
          type="button"
          @click="chooseTheme(theme.id)"
        >
          <span class="theme-option__swatches" aria-hidden="true">
            <i v-for="(color, index) in theme.swatches" :key="index" :style="{ background: color }" />
          </span>
          <span class="grow">
            <strong>{{ theme.label }}</strong>
            <span class="tiny">{{ theme.desc }}</span>
          </span>
          <AppIcon v-if="settings.theme === theme.id" name="check" :size="18" class="theme-option__check" />
        </button>
      </div>
    </BottomSheet>

    <!-- 深色模式 -->
    <BottomSheet v-model:open="darkOpen" title="深色模式" subtitle="夜间查看更舒服">
      <div class="option-list">
        <button
          v-for="option in DARK_OPTIONS"
          :key="option.id"
          class="option-row"
          type="button"
          @click="chooseDarkMode(option.id)"
        >
          <span class="grow">
            <strong>{{ option.label }}</strong>
            <span class="tiny">{{ option.desc }}</span>
          </span>
          <AppIcon v-if="settings.darkMode === option.id" name="check" :size="18" class="option-row__check" />
        </button>
      </div>
    </BottomSheet>

    <!-- 字号 -->
    <BottomSheet v-model:open="fontOpen" title="字号" subtitle="跟随系统设置也可以，这里可以再微调">
      <div class="option-list">
        <button
          v-for="option in FONT_OPTIONS"
          :key="option.value"
          class="option-row"
          type="button"
          @click="chooseFont(option.value)"
        >
          <span class="grow">
            <strong>{{ option.label }}</strong>
            <span class="tiny">{{ option.desc }}</span>
          </span>
          <AppIcon v-if="settings.fontScale === option.value" name="check" :size="18" class="option-row__check" />
        </button>
      </div>
    </BottomSheet>

    <!-- 使用目的 -->
    <BottomSheet v-model:open="goalOpen" title="使用目的" subtitle="会影响首页的提示重点">
      <div class="option-list">
        <button
          v-for="option in GOAL_OPTIONS"
          :key="option.id"
          class="option-row"
          type="button"
          @click="chooseGoal(option.id)"
        >
          <span class="option-row__emoji" aria-hidden="true">{{ option.emoji }}</span>
          <span class="grow">
            <strong>{{ option.title }}</strong>
            <span class="tiny">{{ option.desc }}</span>
          </span>
          <AppIcon v-if="settings.goal === option.id" name="check" :size="18" class="option-row__check" />
        </button>
      </div>
    </BottomSheet>

    <!-- 提醒时间 -->
    <BottomSheet
      :open="timeSheet !== null"
      :title="timeMeta.title"
      :subtitle="timeMeta.desc"
      @update:open="timeSheet = $event ? timeSheet : null"
    >
      <input v-model="timeDraft" class="input time-input" type="time" aria-label="提醒时间" />
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="timeSheet = null">取消</button>
        <button class="btn" type="button" @click="saveTime">保存</button>
      </template>
    </BottomSheet>

    <!-- 日历导出 -->
    <BottomSheet
      v-model:open="icsOpen"
      title="同步到系统日历"
      subtitle="不依赖服务器推送，由系统日历负责提醒"
    >
      <div class="ics-preview">
        <p class="tiny">导入后会生成未来 12 次提醒，标题为：</p>
        <div class="ics-event">
          <span class="ics-event__dot" aria-hidden="true" />
          <span>{{ icsTitle }}</span>
        </div>
        <ul v-if="icsItems.length" class="ics-list">
          <li v-for="item in icsItems" :key="item.when">
            <span>{{ item.when }}</span>
            <span class="tiny">全天</span>
          </li>
        </ul>
        <p v-else class="tiny">记录一次经期后，这里会显示预计日期。</p>
      </div>
      <p class="pill-note">
        <AppIcon name="info" :size="16" />
        <span>下载 .ics 文件后，用系统日历打开并导入即可。预测更新后重新导出，会把同一天的旧事件覆盖。</span>
      </p>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="icsOpen = false">取消</button>
        <button class="btn" type="button" @click="exportIcs">生成 .ics</button>
      </template>
    </BottomSheet>

    <!-- 安装指引 -->
    <BottomSheet v-model:open="installOpen" title="把月月放到主屏幕" subtitle="之后可以像 App 一样打开">
      <div class="install-steps">
        <template v-if="iosHint">
          <p>1. 点击浏览器的「分享」按钮</p>
          <p>2. 选择「添加到主屏幕」，再点「添加」</p>
        </template>
        <template v-else>
          <p>1. 点击浏览器菜单（通常是右上角三个点）</p>
          <p>2. 选择「安装应用」或「添加到主屏幕」</p>
        </template>
        <p class="pill-note">
          <AppIcon name="lock" :size="16" />
          <span>安装不会新建账号，数据仍然只保存在这台设备。</span>
        </p>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="installOpen = false">好的</button>
      </template>
    </BottomSheet>

    <!-- 删除全部数据 -->
    <BottomSheet
      v-model:open="deleteOpen"
      title="删除全部数据？"
      subtitle="这会删除本机所有周期、记录和设置，且无法恢复。"
    >
      <label class="ack">
        <input v-model="deleteAck" type="checkbox" />
        <span>我明白删除后无法恢复，也没有留备份</span>
      </label>
      <p class="tiny">如果想保留数据，建议先到「本地备份与恢复」导出一份备份。</p>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="deleteOpen = false">取消</button>
        <button class="btn btn--danger" type="button" :disabled="!deleteAck || deleting" @click="confirmDelete">
          确认删除全部
        </button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.me {
  gap: 18px;
}

.me__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.me__shield {
  width: 44px;
  height: 44px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.me__lead {
  margin-top: -8px;
}

.profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
}

.profile__avatar {
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--rose-soft), var(--lav-soft));
  color: var(--rose-deep);
}

.profile strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 2px;
}

.backup-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border: 1px dashed var(--rose-line);
  border-radius: 14px;
  background: transparent;
  color: var(--text-2);
  font-size: 0.8125rem;
  text-align: left;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.group__note {
  margin: 2px 4px 0;
}

.row-label {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.row-disabled {
  opacity: 0.45;
}

.list-row:disabled {
  cursor: default;
}

.list-row__danger {
  color: var(--danger);
}

.theme-list,
.option-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.theme-option,
.option-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--card);
  color: var(--text);
  text-align: left;
}

.theme-option--active {
  border-color: var(--rose);
  background: var(--rose-soft);
}

.theme-option__swatches {
  display: flex;
  gap: 3px;
  flex: none;
}

.theme-option__swatches i {
  width: 14px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--text-3) 22%, transparent);
}

.theme-option__swatches i:first-child {
  width: 10px;
  border-radius: 6px 2px 2px 6px;
}

.theme-option__swatches i:last-child {
  width: 10px;
  border-radius: 2px 6px 6px 2px;
}

.theme-option strong,
.option-row strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 1px;
}

.theme-option__check,
.option-row__check {
  color: var(--rose-strong);
  flex: none;
}

.option-row__emoji {
  font-size: 1.25rem;
  flex: none;
}

.time-input {
  font-size: 1.25rem;
  text-align: center;
}

.ics-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ics-event {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--bg-soft);
  font-size: 0.875rem;
}

.ics-event__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--rose-strong);
}

.ics-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.8125rem;
  color: var(--text-2);
}

.ics-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.ack {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--bg-soft);
  font-size: 0.8125rem;
  line-height: 1.55;
  color: var(--text-2);
}

.ack input {
  width: 18px;
  height: 18px;
  margin-top: 1px;
  accent-color: var(--rose-strong);
  flex: none;
}

.install-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.875rem;
  color: var(--text-2);
  line-height: 1.6;
}

.me__footer {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 0 8px;
}
</style>
