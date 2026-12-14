import { formatTimestamp } from '@/lib/date'

export type FeedbackType = 'bug' | 'display' | 'suggestion' | 'other'

export const FEEDBACK_TYPES: { id: FeedbackType; label: string }[] = [
  { id: 'bug', label: '功能异常' },
  { id: 'display', label: '界面显示' },
  { id: 'suggestion', label: '使用建议' },
  { id: 'other', label: '其他问题' },
]

export const FEEDBACK_PAGES = [
  '首页',
  '日历',
  '记录',
  '统计',
  '我的',
  '发现',
  '健康报告',
  '数据与备份',
  '其他',
] as const

export interface FeedbackDraft {
  type: FeedbackType
  page: string
  title: string
  description: string
  contact: string
  includeDiagnostics: boolean
}

export interface FeedbackEnvironment {
  version: string
  buildTime: string
  route: string
  browser: string
  platform: string
  language: string
  viewport: string
  pixelRatio: number
  displayMode: string
  online: string
  theme: string
  generatedAt: string
}

export interface FeedbackValidation {
  ok: boolean
  errors: Partial<Record<'title' | 'description' | 'contact', string>>
}

export function feedbackTypeLabel(type: FeedbackType): string {
  return FEEDBACK_TYPES.find((item) => item.id === type)?.label ?? '其他问题'
}

export function validateFeedback(draft: FeedbackDraft): FeedbackValidation {
  const errors: FeedbackValidation['errors'] = {}
  const title = draft.title.trim()
  const description = draft.description.trim()
  const contact = draft.contact.trim()

  if (title.length > 60) errors.title = '标题请控制在 60 个字以内'
  if (!description) errors.description = '请描述一下遇到的问题或建议'
  else if (description.length < 5) errors.description = '再多写一点吧，至少 5 个字'
  else if (description.length > 1000) errors.description = '描述请控制在 1000 个字以内'
  if (contact.length > 100) errors.contact = '联系方式请控制在 100 个字以内'

  return { ok: Object.keys(errors).length === 0, errors }
}

/**
 * 生成纯文本反馈报告。
 * 只包含表单字段和可选的环境信息，不会读取或附带任何经期/症状/体温等健康数据。
 */
export function formatFeedbackReport(draft: FeedbackDraft, env?: FeedbackEnvironment | null): string {
  const title = draft.title.trim()
  const description = draft.description.trim()
  const contact = draft.contact.trim()

  const lines: string[] = [
    '【Lunae 月月 · 问题反馈】',
    '',
    `类型：${feedbackTypeLabel(draft.type)}`,
    `问题页面：${draft.page || '未选择'}`,
    `标题：${title || '未填写'}`,
    '描述：',
    description || '（未填写）',
    '',
    `联系方式：${contact || '未填写（选填）'}`,
    '',
  ]

  if (draft.includeDiagnostics && env) {
    lines.push(
      '—— 环境信息（不含经期、症状、体温等健康记录）——',
      `应用版本：${env.version}`,
      `构建时间：${formatTimestamp(env.buildTime)}`,
      `当前路由：${env.route}`,
      `浏览器：${env.browser}`,
      `系统：${env.platform}`,
      `语言：${env.language}`,
      `视口：${env.viewport} @${env.pixelRatio}x`,
      `显示模式：${env.displayMode}`,
      `网络：${env.online}`,
      `主题：${env.theme}`,
      `生成时间：${formatTimestamp(env.generatedAt)}`,
      '',
    )
  } else {
    lines.push('环境信息：未附加（反馈只包含你填写的内容）', '')
  }

  lines.push('由 Lunae 月月在本机生成，不会自动上传。')
  return lines.join('\n')
}

export function feedbackFilename(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `lunae-feedback-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}.txt`
}
