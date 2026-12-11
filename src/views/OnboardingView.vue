<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import StepperField from '@/components/ui/StepperField.vue'
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { GOAL_OPTIONS } from '@/domain/options'
import { addDays, formatCNFull, isValidISO, type ISODate } from '@/lib/date'
import { requestPersistentStorage } from '@/lib/pwa'
import type { Goal, ReminderSettings } from '@/domain/types'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()

const step = ref(0)
const slide = ref(0)

const slides = [
  {
    art: 'moon',
    kicker: '温柔记录',
    title: '每一次经期，都值得被好好记住',
    body: '10 秒完成一次打卡，周期环一眼看懂现在走到哪里。',
  },
  {
    art: 'ring',
    kicker: '越记越准',
    title: '预测会慢慢长成你的样子',
    body: '基于你自己的历史数据，而不是一个标准答案。周期波动也会被看见。',
  },
  {
    art: 'lock',
    kicker: '只属于你',
    title: '不上传，不注册，不打扰',
    body: '数据经 AES-256 加密后只保存在这台设备，随时可以一键删除。',
  },
] as const

const currentSlide = computed(() => slides[slide.value])

const goal = ref<Goal>('track')
const dateInput = ref<ISODate | ''>('')
const dateTouched = ref(false)
const avgCycle = ref(28)
const periodLength = ref(5)
const advancedOpen = ref(false)
const lutealLength = ref(14)
const reminders = reactive<ReminderSettings>({
  periodSoon: true,
  ovulation: false,
  periodEnd: true,
  dailyLog: false,
  dailyLogTime: '21:00',
  pill: false,
  pillTime: '21:00',
  privacyMode: true,
})
const consent = ref(false)
const privacyOpen = ref(false)
const saving = ref(false)

watch(dateInput, (value) => {
  if (typeof value === 'string' && isValidISO(value)) dateTouched.value = true
})

const lastPeriodStart = computed<ISODate | null>(() =>
  dateTouched.value && typeof dateInput.value === 'string' && isValidISO(dateInput.value)
    ? dateInput.value
    : null,
)

const isIntro = computed(() => step.value === 0)
const stepNumbers = [1, 2, 3, 4, 5]
const progressIndex = computed(() => Math.min(5, Math.max(1, step.value)))

const canContinue = computed(() => {
  if (step.value === 5) return consent.value
  return true
})

const primaryText = computed(() => {
  if (isIntro.value) return slide.value < slides.length - 1 ? '继续' : '开始了解我的周期'
  if (step.value === 5) return saving.value ? '正在准备…' : '开始使用月月'
  return '继续'
})

function scrollTop(): void {
  document.querySelector<HTMLElement>('.app-scroll')?.scrollTo({ top: 0, behavior: 'smooth' })
}

function pickDate(daysAgo: number): void {
  dateInput.value = addDays(store.today, -daysAgo)
  dateTouched.value = true
}

function clearDate(): void {
  dateTouched.value = false
  dateInput.value = ''
}

function next(): void {
  if (isIntro.value) {
    if (slide.value < slides.length - 1) {
      slide.value += 1
      return
    }
    step.value = 1
    scrollTop()
    return
  }
  if (step.value < 5) {
    if (step.value === 2 && lastPeriodStart.value && lastPeriodStart.value > store.today) {
      ui.toast('上次经期日期不能晚于今天', 'error')
      return
    }
    step.value += 1
    scrollTop()
    return
  }
  void finish()
}

function back(): void {
  if (isIntro.value) {
    if (slide.value > 0) slide.value -= 1
    return
  }
  if (step.value > 1) {
    step.value -= 1
    scrollTop()
  } else {
    step.value = 0
    slide.value = slides.length - 1
    scrollTop()
  }
}

function skipIntro(): void {
  step.value = 1
  scrollTop()
}

const canGoBack = computed(() => !isIntro.value || slide.value > 0)

async function finish(): Promise<void> {
  if (saving.value || !consent.value) return
  saving.value = true
  try {
    await store.completeOnboarding({
      goal: goal.value,
      avgCycle: avgCycle.value,
      periodLength: periodLength.value,
      lutealLength: lutealLength.value,
      lastPeriodStart: lastPeriodStart.value,
      reminders: { ...reminders },
    })
    void requestPersistentStorage()
    ui.toast('欢迎来到月月 🌙', 'success')
    const redirect = route.query.redirect
    if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
      await router.replace(redirect)
    } else {
      await router.replace('/')
    }
  } catch (error) {
    ui.toast(error instanceof Error ? error.message : '初始化失败，请稍后再试', 'error')
  } finally {
    saving.value = false
  }
}

const dateSummary = computed(() =>
  dateTouched.value && dateInput.value ? formatCNFull(dateInput.value) : '还没有选择',
)
</script>

<template>
  <div class="ob">
    <header class="ob__brand">
      <span class="ob__logo" aria-hidden="true"><AppIcon name="moon" :size="18" /></span>
      <span class="ob__brand-name">Lunae 月月</span>
      <button v-if="isIntro" class="btn--text ob__skip" type="button" @click="skipIntro">
        跳过介绍
      </button>
    </header>

    <div class="ob__progress" role="progressbar" :aria-valuenow="isIntro ? slide + 1 : progressIndex" aria-valuemin="1" :aria-valuemax="isIntro ? 3 : 5">
      <span
        v-for="index in isIntro ? slides.length : stepNumbers.length"
        :key="index"
        class="ob__dot"
        :class="{ 'ob__dot--on': isIntro ? index - 1 <= slide : index <= progressIndex }"
      />
      <span class="sr-only">{{ isIntro ? `第 ${slide + 1} 页，共 3 页` : `第 ${progressIndex} 步，共 5 步` }}</span>
    </div>

    <Transition name="page" mode="out-in">
      <!-- 欢迎轮播 -->
      <section v-if="isIntro" :key="`slide-${slide}`" class="ob__body ob__body--intro">
        <div class="ob-art" :class="`ob-art--${currentSlide.art}`" aria-hidden="true">
          <template v-if="currentSlide.art === 'moon'">
            <svg class="ob-art__moon" viewBox="0 0 200 200" role="img" aria-label="月亮">
              <defs>
                <linearGradient id="ob-moon-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stop-color="#F9A3BA" />
                  <stop offset="1" stop-color="#C73A63" />
                </linearGradient>
                <mask id="ob-moon-mask">
                  <circle cx="100" cy="100" r="74" fill="white" />
                  <circle cx="137" cy="81" r="65" fill="black" />
                </mask>
              </defs>
              <circle cx="100" cy="100" r="74" fill="url(#ob-moon-grad)" mask="url(#ob-moon-mask)" />
            </svg>
            <span class="ob-art__star ob-art__star--1">✦</span>
            <span class="ob-art__star ob-art__star--2">✧</span>
            <span class="ob-art__circle" />
          </template>
          <template v-else-if="currentSlide.art === 'ring'">
            <svg viewBox="0 0 220 220" class="ob-art__ring">
              <circle cx="110" cy="110" r="82" fill="none" stroke="var(--rose-soft)" stroke-width="16" />
              <circle
                cx="110"
                cy="110"
                r="82"
                fill="none"
                stroke="var(--rose)"
                stroke-width="16"
                stroke-linecap="round"
                stroke-dasharray="120 516"
                transform="rotate(-90 110 110)"
              />
              <circle
                cx="110"
                cy="110"
                r="82"
                fill="none"
                stroke="var(--lav)"
                stroke-width="16"
                stroke-dasharray="40 516"
                stroke-dashoffset="-300"
                transform="rotate(-90 110 110)"
              />
              <circle
                cx="110"
                cy="110"
                r="82"
                fill="none"
                stroke="var(--milk)"
                stroke-width="16"
                stroke-dasharray="170 516"
                stroke-dashoffset="-350"
                transform="rotate(-90 110 110)"
              />
              <circle cx="110" cy="27" r="7" fill="var(--card)" stroke="var(--rose-strong)" stroke-width="4" />
            </svg>
            <div class="ob-art__ring-center">
              <span class="num">28</span>
              <span class="tiny">天</span>
            </div>
          </template>
          <template v-else>
            <div class="ob-art__shield">
              <AppIcon name="lock" :size="40" />
            </div>
            <span class="ob-art__tag">仅本机</span>
          </template>
        </div>

        <div class="ob__copy">
          <p class="ob__kicker">{{ currentSlide.kicker }}</p>
          <h1 class="ob__title">{{ currentSlide.title }}</h1>
          <p class="ob__body-text">{{ currentSlide.body }}</p>
        </div>
      </section>

      <!-- 使用目的 -->
      <section v-else-if="step === 1" key="goal" class="ob__body">
        <div class="ob__copy">
          <p class="ob__kicker">第 1 步 · 了解你</p>
          <h1 class="ob__title">你来月月，最想做什么？</h1>
          <p class="ob__body-text">这会决定首页更强调什么，之后也可以随时修改。</p>
        </div>
        <div class="goal-list">
          <button
            v-for="option in GOAL_OPTIONS"
            :key="option.id"
            type="button"
            class="goal"
            :class="{ 'goal--on': goal === option.id }"
            :aria-pressed="goal === option.id"
            @click="goal = option.id"
          >
            <span class="goal__emoji" aria-hidden="true">{{ option.emoji }}</span>
            <span class="grow">
              <strong>{{ option.title }}</strong>
              <span class="tiny">{{ option.desc }}</span>
            </span>
            <span class="radio" :class="{ 'radio--on': goal === option.id }">
              <AppIcon v-if="goal === option.id" name="check" :size="13" />
            </span>
          </button>
        </div>
      </section>

      <!-- 上次经期 -->
      <section v-else-if="step === 2" key="date" class="ob__body">
        <div class="ob__copy">
          <p class="ob__kicker">第 2 步 · 起点</p>
          <h1 class="ob__title">上次月经是哪天开始的？</h1>
          <p class="ob__body-text">只用来推算下一次经期。记不清也没关系，先跳过。</p>
        </div>

        <div class="card date-card">
          <p class="muted">上次月经第一天</p>
          <p class="date-card__value num">{{ dateSummary }}</p>
          <input v-model="dateInput" class="input date-card__input" type="date" :max="store.today" aria-label="上次月经第一天" />
          <div class="chip-row date-card__quick">
            <button class="chip chip--sm" type="button" @click="pickDate(0)">今天</button>
            <button class="chip chip--sm" type="button" @click="pickDate(3)">3 天前</button>
            <button class="chip chip--sm" type="button" @click="pickDate(7)">7 天前</button>
            <button class="chip chip--sm" :class="{ 'chip--on': !dateTouched }" type="button" @click="clearDate">
              记不清
            </button>
          </div>
        </div>
        <p class="pill-note">
          <AppIcon name="info" :size="16" />
          <span>如果现在正在经期，选今天就好。之后在首页点「大姨妈来了」也能随时开始新的记录。</span>
        </p>
      </section>

      <!-- 周期设置 -->
      <section v-else-if="step === 3" key="cycle" class="ob__body">
        <div class="ob__copy">
          <p class="ob__kicker">第 3 步 · 节律</p>
          <h1 class="ob__title">你的周期大概多长？</h1>
          <p class="ob__body-text">不确定就用默认值，记录 3 个周期后会自动按你的数据计算。</p>
        </div>

        <div class="card setup">
          <div class="setup__field">
            <div class="setup__label">
              <strong>平均周期</strong>
              <span class="tiny">两次经期第一天的间隔</span>
            </div>
            <StepperField v-model="avgCycle" :min="20" :max="45" unit="天" label="平均周期" />
          </div>
          <div class="setup__field">
            <div class="setup__label">
              <strong>经期天数</strong>
              <span class="tiny">每次大概持续几天</span>
            </div>
            <StepperField v-model="periodLength" :min="1" :max="15" unit="天" label="经期天数" />
          </div>

          <button class="setup__advanced" type="button" :aria-expanded="advancedOpen" @click="advancedOpen = !advancedOpen">
            <span>高级设置 · 黄体期长度</span>
            <AppIcon name="chevron-down" :size="15" :class="{ 'setup__chevron--open': advancedOpen }" />
          </button>
          <div v-if="advancedOpen" class="setup__field setup__field--nested">
            <div class="setup__label">
              <strong>黄体期长度</strong>
              <span class="tiny">排卵到下次经期的天数，多数人 12–16 天</span>
            </div>
            <StepperField v-model="lutealLength" :min="9" :max="18" unit="天" label="黄体期长度" />
          </div>
        </div>

        <p class="pill-note pill-note--lav">
          <AppIcon name="info" :size="16" />
          <span>周期 21–35 天都属于常见范围。如果经常短于 21 天或长于 35 天，可以留意并咨询医生。</span>
        </p>
      </section>

      <!-- 提醒 -->
      <section v-else-if="step === 4" key="reminders" class="ob__body">
        <div class="ob__copy">
          <p class="ob__kicker">第 4 步 · 陪伴</p>
          <h1 class="ob__title">要不要一点点提醒？</h1>
          <p class="ob__body-text">全部可以跳过，之后在「我的」里随时打开。</p>
        </div>

        <div class="list-card">
          <div class="list-row">
            <span class="row-label">经期将至<span class="tiny">预测日前 1–3 天，打开 App 时提示</span></span>
            <ToggleSwitch v-model="reminders.periodSoon" label="经期将至提醒" />
          </div>
          <div class="list-row">
            <span class="row-label">经期结束确认<span class="tiny">经期第 5 天后询问是否结束</span></span>
            <ToggleSwitch v-model="reminders.periodEnd" label="经期结束确认" />
          </div>
          <div class="list-row">
            <span class="row-label">每日记录提醒<span class="tiny">21:00 提醒你花 10 秒记录</span></span>
            <ToggleSwitch v-model="reminders.dailyLog" label="每日记录提醒" />
          </div>
          <div class="list-row">
            <span class="row-label">排卵日提醒<span class="tiny">默认关闭，备孕时可以打开</span></span>
            <ToggleSwitch v-model="reminders.ovulation" label="排卵日提醒" />
          </div>
          <div class="list-row">
            <span class="row-label">通知隐私模式<span class="tiny">导出的日历里显示「小月提醒」</span></span>
            <ToggleSwitch v-model="reminders.privacyMode" label="通知隐私模式" />
          </div>
        </div>
        <p class="tiny">月月不使用服务器推送。提醒来自站内横幅和可导入系统日历的 .ics 文件。</p>
      </section>

      <!-- 隐私同意 -->
      <section v-else key="consent" class="ob__body">
        <div class="ob__copy">
          <p class="ob__kicker">第 5 步 · 你的数据</p>
          <h1 class="ob__title">最后，确认一下数据怎么放</h1>
          <p class="ob__body-text">经期信息属于敏感个人信息，所以我们把它留在你身边。</p>
        </div>

        <ul class="privacy-list">
          <li class="privacy-item">
            <span class="privacy-item__icon"><AppIcon name="lock" :size="18" /></span>
            <div>
              <strong>本地加密</strong>
              <p class="tiny">数据用 AES-256-GCM 加密后写入本机 IndexedDB，密钥不出这台设备。</p>
            </div>
          </li>
          <li class="privacy-item">
            <span class="privacy-item__icon"><AppIcon name="shield" :size="18" /></span>
            <div>
              <strong>没有账号，也不上传</strong>
              <p class="tiny">不收集手机号、位置或通讯录，不接广告 SDK，不向第三方出售数据。</p>
            </div>
          </li>
          <li class="privacy-item">
            <span class="privacy-item__icon"><AppIcon name="trash" :size="18" /></span>
            <div>
              <strong>你可以随时删除</strong>
              <p class="tiny">在「我的 → 删除全部数据」一键清除，或导出备份带走。</p>
            </div>
          </li>
        </ul>

        <label class="consent">
          <input v-model="consent" type="checkbox" />
          <span>
            我已阅读并同意
            <button class="consent__link" type="button" @click.stop.prevent="privacyOpen = true">
              《隐私与数据说明》
            </button>
            ，知悉经期数据将仅保存在本机。
          </span>
        </label>
        <p class="tiny consent__minor">如果你未满 18 岁，建议在监护人指导下使用。</p>
      </section>
    </Transition>

    <footer class="ob__foot">
      <button v-if="isIntro" class="btn" type="button" @click="next">{{ primaryText }}</button>
      <template v-else>
        <button v-if="canGoBack" class="btn btn--ghost ob__back" type="button" aria-label="上一步" @click="back">
          <AppIcon name="arrow-left" :size="18" />
        </button>
        <button class="btn" type="button" :disabled="!canContinue || saving" @click="next">
          {{ primaryText }}
        </button>
      </template>
    </footer>

    <BottomSheet v-model:open="privacyOpen" title="隐私与数据说明" subtitle="用最简单的话说清楚">
      <div class="privacy-sheet">
        <p><strong>数据存在哪里？</strong>只存在这台设备的浏览器数据库（IndexedDB），使用 AES-256-GCM 加密，密钥由本机生成且不可导出。</p>
        <p><strong>会上传吗？</strong>不会。月月没有账号体系，也没有服务器数据库。除非你主动导出文件，数据不会离开设备。</p>
        <p><strong>会收集其他信息吗？</strong>不会。没有广告 SDK、没有第三方统计、不读取通讯录和位置。</p>
        <p><strong>怎么彻底删除？</strong>「我的 → 删除全部数据」会清除周期、记录与设置；也可以在浏览器设置里清除本站数据。</p>
        <p><strong>换设备怎么办？</strong>先在「本地备份与恢复」导出一份加密前的 JSON 备份，再在新设备导入。请妥善保管备份文件。</p>
        <p class="tiny">月月提供健康记录与科普参考，不构成医疗建议，也不能作为避孕依据。</p>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="privacyOpen = false">明白了</button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.ob {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 100%;
  padding: calc(18px + env(safe-area-inset-top)) 20px calc(18px + env(safe-area-inset-bottom));
  position: relative;
  z-index: 1;
}

.ob__brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ob__logo {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.ob__brand-name {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--text-2);
}

.ob__skip {
  margin-left: auto;
  color: var(--text-3);
}

.ob__progress {
  display: flex;
  gap: 6px;
  align-items: center;
}

.ob__dot {
  height: 4px;
  flex: 1;
  border-radius: 999px;
  background: var(--line);
  transition: background 0.3s var(--ease-soft);
}

.ob__dot--on {
  background: var(--rose);
}

.ob__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-top: 8px;
}

.ob__body--intro {
  justify-content: center;
  gap: 28px;
  padding-bottom: 12px;
}

.ob__copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ob__kicker {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--rose-strong);
}

.ob__title {
  font-size: 1.5rem;
  line-height: 1.45;
  letter-spacing: 0.005em;
}

.ob__body-text {
  font-size: 0.875rem;
  line-height: 1.75;
  color: var(--text-2);
}

/* 插画 */
.ob-art {
  position: relative;
  width: 100%;
  height: 240px;
  display: grid;
  place-items: center;
}

.ob-art__moon {
  width: 164px;
  height: 164px;
  filter: drop-shadow(0 24px 40px color-mix(in srgb, var(--rose) 32%, transparent));
  animation: floaty 5s ease-in-out infinite;
}

.ob-art__star {
  position: absolute;
  color: var(--lav);
  font-size: 1.125rem;
  animation: twinkle 3s ease-in-out infinite;
}

.ob-art__star--1 {
  top: 40px;
  right: 68px;
}

.ob-art__star--2 {
  bottom: 56px;
  left: 62px;
  color: var(--rose);
  animation-delay: 1.2s;
}

.ob-art__circle {
  position: absolute;
  width: 210px;
  height: 210px;
  border-radius: 50%;
  border: 1px dashed var(--rose-line);
  z-index: -1;
}

.ob-art--ring {
  height: 250px;
}

.ob-art__ring {
  width: 220px;
  height: 220px;
}

.ob-art__ring-center {
  position: absolute;
  display: flex;
  align-items: baseline;
  gap: 3px;
}

.ob-art__ring-center .num {
  font-size: 2.5rem;
  font-weight: 700;
}

.ob-art__shield {
  width: 128px;
  height: 128px;
  border-radius: 36px;
  display: grid;
  place-items: center;
  color: var(--rose-deep);
  background: linear-gradient(150deg, var(--rose-soft), var(--lav-soft));
  box-shadow: 0 24px 50px color-mix(in srgb, var(--lav) 26%, transparent);
  animation: floaty 5s ease-in-out infinite;
}

.ob-art__tag {
  position: absolute;
  bottom: 42px;
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--card);
  color: var(--text-2);
  font-size: 0.75rem;
  box-shadow: var(--shadow-soft);
}

@keyframes floaty {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-8px);
  }
}

@keyframes twinkle {
  0%,
  100% {
    opacity: 0.4;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}

/* 目的 */
.goal-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.goal {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--card);
  color: var(--text);
  text-align: left;
  transition:
    border-color 0.18s,
    background 0.18s,
    transform 0.18s;
}

.goal:active {
  transform: scale(0.99);
}

.goal--on {
  border-color: var(--rose);
  background: var(--rose-soft);
}

.goal__emoji {
  font-size: 1.375rem;
  flex: none;
}

.goal strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 2px;
}

.radio {
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  display: grid;
  place-items: center;
  color: #fff;
}

.radio--on {
  background: var(--rose-strong);
  border-color: var(--rose-strong);
}

/* 日期 */
.date-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.date-card__value {
  font-size: 1.5rem;
  font-weight: 700;
}

.date-card__input {
  margin-top: 8px;
}

.date-card__quick {
  margin-top: 4px;
}

/* 周期设置 */
.setup {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.setup__field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setup__label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.setup__label strong {
  font-size: 0.9375rem;
}

.setup__advanced {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border: 0;
  background: transparent;
  padding: 4px 0 0;
  color: var(--text-2);
  font-size: 0.8125rem;
}

.setup__field--nested {
  padding-top: 12px;
  border-top: 1px dashed var(--line);
}

.setup__chevron--open {
  transform: rotate(180deg);
}

/* 隐私 */
.privacy-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.privacy-item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px;
  border-radius: 18px;
  background: var(--card);
  box-shadow: var(--shadow-soft);
}

.privacy-item__icon {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.privacy-item strong {
  display: block;
  font-size: 0.875rem;
  margin-bottom: 2px;
}

.consent {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  border-radius: 18px;
  background: var(--bg-soft);
  font-size: 0.8125rem;
  line-height: 1.65;
  color: var(--text-2);
}

.consent input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  flex: none;
  accent-color: var(--rose-strong);
}

.consent__link {
  border: 0;
  background: none;
  padding: 0;
  color: var(--rose-strong);
  font-size: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.consent__minor {
  margin-top: -6px;
}

/* 底部 */
.ob__foot {
  position: sticky;
  bottom: 0;
  display: flex;
  gap: 10px;
  padding-top: 12px;
  padding-bottom: 2px;
  background: linear-gradient(to bottom, transparent, var(--bg) 30%);
}

.ob__back {
  width: 52px;
  flex: none;
  padding: 0;
}

.row-label {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.privacy-sheet {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 0.8125rem;
  line-height: 1.75;
  color: var(--text-2);
}

.privacy-sheet strong {
  color: var(--text);
}

@media (max-width: 360px) {
  .ob__title {
    font-size: 1.375rem;
  }
  .ob-art {
    height: 200px;
  }
  .ob-art--ring {
    height: 210px;
  }
}
</style>
