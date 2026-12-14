<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue'
import { useUiStore } from '@/stores/useUiStore'
import { FEEDBACK_EMAIL, APP_VERSION, BUILD_TIME } from '@/lib/appInfo'
import { collectFeedbackEnvironment } from '@/lib/diagnostics'
import { downloadText } from '@/data/backup'
import {
  FEEDBACK_PAGES,
  FEEDBACK_TYPES,
  feedbackFilename,
  feedbackTypeLabel,
  formatFeedbackReport,
  validateFeedback,
  type FeedbackDraft,
  type FeedbackEnvironment,
} from '@/domain/feedback'
import { formatTimestamp } from '@/lib/date'

const ui = useUiStore()

function defaultDraft(): FeedbackDraft {
  return {
    type: 'bug',
    page: '其他',
    title: '',
    description: '',
    contact: '',
    includeDiagnostics: true,
  }
}

const DRAFT_KEY = 'lunae-feedback-draft-v1'

const draft = reactive<FeedbackDraft>(defaultDraft())
const attempted = ref(false)
const sendOpen = ref(false)
const report = ref('')
const restoredDraft = ref(false)
const descriptionRef = ref<HTMLTextAreaElement | null>(null)
const previewEnvironment = ref<FeedbackEnvironment | null>(null)

const validation = computed(() => validateFeedback(draft))
const descriptionCount = computed(() => draft.description.length)
const canShare = computed(
  () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
)
const buildLabel = computed(() => formatTimestamp(BUILD_TIME))
const mailtoHref = computed(() => {
  if (!FEEDBACK_EMAIL) return ''
  const title = draft.title.trim()
  const subject = `[Lunae] ${feedbackTypeLabel(draft.type)}${title ? `：${title}` : ''}`
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(report.value)}`
})

const diagnosticsRows = computed(() => {
  const env = previewEnvironment.value
  if (!env) return []
  return [
    { label: '应用版本', value: env.version },
    { label: '构建时间', value: formatTimestamp(env.buildTime) },
    { label: '浏览器', value: env.browser },
    { label: '系统', value: env.platform },
    { label: '语言', value: env.language },
    { label: '视口', value: `${env.viewport} @${env.pixelRatio}x` },
    { label: '显示模式', value: env.displayMode },
    { label: '当前路由', value: env.route },
  ]
})

function refreshEnvironment(): void {
  previewEnvironment.value = collectFeedbackEnvironment('/feedback')
}

onMounted(() => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FeedbackDraft>
      const type = FEEDBACK_TYPES.some((item) => item.id === parsed.type) ? parsed.type : 'bug'
      Object.assign(draft, {
        type,
        page: typeof parsed.page === 'string' ? parsed.page : '其他',
        title: typeof parsed.title === 'string' ? parsed.title : '',
        description: typeof parsed.description === 'string' ? parsed.description : '',
        contact: typeof parsed.contact === 'string' ? parsed.contact : '',
        includeDiagnostics:
          typeof parsed.includeDiagnostics === 'boolean' ? parsed.includeDiagnostics : true,
      })
      restoredDraft.value = Boolean(draft.description.trim() || draft.title.trim())
    }
  } catch {
    /* 草稿损坏时忽略 */
  }
  refreshEnvironment()
})

watch(
  draft,
  () => {
    try {
      const hasContent = Boolean(draft.description.trim() || draft.title.trim() || draft.contact.trim())
      if (!hasContent) {
        localStorage.removeItem(DRAFT_KEY)
        return
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft }))
    } catch {
      /* 隐私模式下忽略 */
    }
  },
  { deep: true },
)

watch(
  () => draft.includeDiagnostics,
  (enabled) => {
    if (enabled) refreshEnvironment()
  },
)

function fieldError(field: 'title' | 'description' | 'contact'): string | undefined {
  return attempted.value ? validation.value.errors[field] : undefined
}

function prepareSend(): void {
  attempted.value = true
  if (!validation.value.ok) {
    void nextTick(() => {
      if (validation.value.errors.description) descriptionRef.value?.focus()
    })
    ui.toast('还有一点信息没有填完整', 'error')
    return
  }
  const env = draft.includeDiagnostics ? collectFeedbackEnvironment('/feedback') : null
  previewEnvironment.value = env
  report.value = formatFeedbackReport(draft, env)
  sendOpen.value = true
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}

async function copyReport(): Promise<void> {
  const ok = await copyText(report.value)
  ui.toast(ok ? '反馈内容已复制，发送给开发者就可以啦' : '复制失败，试试下载反馈文件', ok ? 'success' : 'error')
}

async function downloadReport(): Promise<void> {
  downloadText(feedbackFilename(), report.value, 'text/plain;charset=utf-8')
  ui.toast('反馈文件已下载', 'success')
}

async function shareReport(): Promise<void> {
  if (!canShare.value) {
    await copyReport()
    return
  }
  try {
    await navigator.share({
      title: 'Lunae 月月 · 问题反馈',
      text: report.value,
    })
  } catch (error) {
    if ((error as DOMException)?.name === 'AbortError') return
    const ok = await copyText(report.value)
    ui.toast(ok ? '分享没有成功，已帮你复制内容' : '分享失败，可以试试下载文件', ok ? 'success' : 'error')
  }
}

function clearDraft(): void {
  Object.assign(draft, defaultDraft())
  attempted.value = false
  restoredDraft.value = false
  sendOpen.value = false
  report.value = ''
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* 忽略 */
  }
  ui.toast('已清空反馈草稿')
}
</script>

<template>
  <div class="page feedback-page">
    <PageHeader title="问题反馈" eyebrow="帮助我们做得更好" fallback="/me" />

    <section class="intro">
      <div class="intro__icon"><AppIcon name="bug" :size="22" /></div>
      <div>
        <h1>遇到异常，或者有话想说？</h1>
        <p>
          功能出错、显示不对、用起来不顺，都可以告诉我们。描述得越具体，越容易定位问题。
        </p>
      </div>
    </section>

    <p v-if="restoredDraft" class="restored">
      <AppIcon name="info" :size="14" />
      已恢复上次未发送的草稿
    </p>

    <form class="feedback-form" @submit.prevent="prepareSend">
      <section class="card form-card">
        <div>
          <p class="field-label">问题类型</p>
          <div class="type-chips">
            <button
              v-for="option in FEEDBACK_TYPES"
              :key="option.id"
              type="button"
              class="chip"
              :class="{ 'chip--on': draft.type === option.id }"
              :aria-pressed="draft.type === option.id"
              @click="draft.type = option.id"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <label class="field">
          <span class="field-label">问题发生在哪个页面</span>
          <select v-model="draft.page" class="select" aria-label="问题发生在哪个页面">
            <option v-for="option in FEEDBACK_PAGES" :key="option" :value="option">{{ option }}</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">标题 <span class="tiny">选填</span></span>
          <input
            v-model="draft.title"
            class="input"
            type="text"
            maxlength="60"
            placeholder="例如：切换月份后记录消失"
          />
          <span v-if="fieldError('title')" class="field-error" role="alert">{{ fieldError('title') }}</span>
        </label>

        <label class="field">
          <span class="field-label">详细描述</span>
          <textarea
            ref="descriptionRef"
            v-model="draft.description"
            class="textarea feedback-textarea"
            maxlength="1000"
            placeholder="发生了什么？你期望怎样？如果方便，也可以写下复现步骤。"
            aria-describedby="feedback-description-hint"
          />
          <span class="field-meta">
            <span id="feedback-description-hint" class="tiny">至少 5 个字，不需要包含任何经期记录</span>
            <span class="tiny num">{{ descriptionCount }}/1000</span>
          </span>
          <span v-if="fieldError('description')" class="field-error" role="alert">
            {{ fieldError('description') }}
          </span>
        </label>

        <label class="field">
          <span class="field-label">联系方式 <span class="tiny">选填，仅用于回复你</span></span>
          <input
            v-model="draft.contact"
            class="input"
            type="text"
            maxlength="100"
            placeholder="邮箱、微信或其他联系方式"
          />
          <span v-if="fieldError('contact')" class="field-error" role="alert">{{ fieldError('contact') }}</span>
        </label>
      </section>

      <section class="card diagnostics">
        <div class="diagnostics__head">
          <div class="grow">
            <strong>附加环境信息</strong>
            <p class="tiny">版本、浏览器、屏幕尺寸等，不包含经期、症状、体温等记录。</p>
          </div>
          <ToggleSwitch
            :model-value="draft.includeDiagnostics"
            label="附加环境信息"
            @update:model-value="draft.includeDiagnostics = $event"
          />
        </div>

        <dl v-if="draft.includeDiagnostics" class="diagnostics__list">
          <div v-for="row in diagnosticsRows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
        <p v-else class="tiny">已关闭：反馈将只包含你填写的内容。</p>
      </section>

      <div class="feedback-actions">
        <button class="btn" type="submit">
          <AppIcon name="bug" :size="18" />
          生成反馈
        </button>
        <button class="btn btn--text" type="button" @click="clearDraft">清空草稿</button>
      </div>
      <p class="tiny feedback-hint">
        生成后可以选择分享、复制或下载文件。月月不会自动上传，也不会读取你的经期记录。
      </p>
    </form>

    <footer class="feedback-foot">
      <p class="tiny">
        Lunae 月月 v{{ APP_VERSION }} · 构建于 {{ buildLabel }}
      </p>
      <p class="tiny">
        <template v-if="FEEDBACK_EMAIL">也可以发送到 {{ FEEDBACK_EMAIL }}</template>
        <template v-else>把反馈发送到你获取安装链接的渠道即可</template>
      </p>
    </footer>

    <BottomSheet
      v-model:open="sendOpen"
      title="发送反馈"
      subtitle="月月不会自动上传，请选择你信任的方式"
    >
      <div class="send-list">
        <button v-if="canShare" type="button" class="send-option" @click="shareReport">
          <span class="send-option__icon"><AppIcon name="share" :size="19" /></span>
          <span class="grow">
            <strong>分享到其他 App</strong>
            <span class="tiny">微信、邮件、备忘录等</span>
          </span>
          <AppIcon name="chevron-right" :size="16" />
        </button>

        <button type="button" class="send-option" @click="copyReport">
          <span class="send-option__icon"><AppIcon name="copy" :size="19" /></span>
          <span class="grow">
            <strong>复制反馈内容</strong>
            <span class="tiny">粘贴到你常用的聊天或邮件里</span>
          </span>
          <AppIcon name="chevron-right" :size="16" />
        </button>

        <button type="button" class="send-option" @click="downloadReport">
          <span class="send-option__icon"><AppIcon name="download" :size="19" /></span>
          <span class="grow">
            <strong>下载反馈文件</strong>
            <span class="tiny">.txt 文本，方便稍后发送</span>
          </span>
          <AppIcon name="chevron-right" :size="16" />
        </button>

        <a v-if="FEEDBACK_EMAIL" class="send-option" :href="mailtoHref" @click="sendOpen = false">
          <span class="send-option__icon"><AppIcon name="file" :size="19" /></span>
          <span class="grow">
            <strong>发送邮件</strong>
            <span class="tiny">{{ FEEDBACK_EMAIL }}</span>
          </span>
          <AppIcon name="chevron-right" :size="16" />
        </a>
      </div>

      <details class="report-preview">
        <summary>预览反馈内容</summary>
        <pre>{{ report }}</pre>
      </details>

      <p class="tiny send-note">
        <template v-if="FEEDBACK_EMAIL">
          邮件内容可能因客户端限制被截断，长反馈建议复制或下载后发送。
        </template>
        <template v-else>如果找不到发送渠道，可以把复制的内容发给你获取安装链接的人。</template>
      </p>

      <template #footer>
        <button class="btn" type="button" @click="sendOpen = false">完成</button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.feedback-page {
  gap: 16px;
}

.intro {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 16px;
  border-radius: var(--radius-card);
  background: var(--rose-soft);
}

.intro__icon {
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--card) 60%, transparent);
  color: var(--rose-deep);
}

.intro h1 {
  font-size: 1.125rem;
  line-height: 1.5;
  margin-bottom: 4px;
}

.intro p {
  font-size: 0.8125rem;
  line-height: 1.75;
  color: var(--text-2);
}

.restored {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  margin-top: -6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--bg-soft);
  color: var(--text-3);
  font-size: 0.75rem;
}

.feedback-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.type-chips {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.type-chips .chip {
  width: 100%;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.field-label {
  margin: 0;
}

.field .select {
  appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, var(--text-3) 50%),
    linear-gradient(135deg, var(--text-3) 50%, transparent 50%);
  background-position:
    calc(100% - 18px) 52%,
    calc(100% - 13px) 52%;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  padding-right: 36px;
}

.feedback-textarea {
  min-height: 132px;
}

.field-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.field-error {
  color: var(--danger);
  font-size: 0.75rem;
  line-height: 1.5;
}

.diagnostics {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.diagnostics__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.diagnostics__head strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 2px;
}

.diagnostics__list {
  display: flex;
  flex-direction: column;
  gap: 0;
  border-top: 1px dashed var(--line);
}

.diagnostics__list > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 2px;
  border-bottom: 1px dashed var(--line);
  font-size: 0.75rem;
}

.diagnostics__list dt {
  color: var(--text-3);
  flex: none;
}

.diagnostics__list dd {
  margin: 0;
  color: var(--text-2);
  text-align: right;
  word-break: break-word;
}

.feedback-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 2px;
}

.feedback-hint {
  text-align: center;
  padding: 0 10px;
}

.feedback-foot {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
  padding: 2px 0 8px;
  text-align: center;
}

.send-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.send-option {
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
  font: inherit;
  text-decoration: none;
}

.send-option:active {
  background: var(--bg-soft);
}

.send-option__icon {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 13px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.send-option strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 1px;
}

.report-preview {
  border-radius: 14px;
  background: var(--bg-soft);
  padding: 10px 12px;
}

.report-preview summary {
  cursor: pointer;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-2);
}

.report-preview pre {
  margin: 10px 0 0;
  max-height: 260px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: var(--font-sans);
  font-size: 0.7rem;
  line-height: 1.7;
  color: var(--text-2);
}

.send-note {
  padding: 0 2px;
}
</style>
