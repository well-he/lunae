import { describe, expect, it } from 'vitest'
import type { FeedbackDraft, FeedbackEnvironment } from '@/domain/feedback'
import {
  feedbackFilename,
  feedbackTypeLabel,
  formatFeedbackReport,
  validateFeedback,
} from '@/domain/feedback'

const base: FeedbackDraft = {
  type: 'bug',
  page: '日历',
  title: '切换月份后记录消失',
  description: '在日历切换到上个月再回来，今天的记录圆点不见了，刷新后才恢复。',
  contact: 'me@example.com',
  includeDiagnostics: true,
}

const environment: FeedbackEnvironment = {
  version: '1.1.0',
  buildTime: '2026-12-14T02:20:00.000Z',
  route: '/feedback',
  browser: 'Chrome 158',
  platform: 'Windows',
  language: 'zh-CN',
  viewport: '390×844',
  pixelRatio: 2,
  displayMode: '浏览器标签页',
  online: '在线',
  theme: 'sakura',
  generatedAt: '2026-12-14T02:30:00.000Z',
}

describe('问题反馈', () => {
  it('校验描述长度', () => {
    expect(validateFeedback({ ...base, description: '' }).ok).toBe(false)
    expect(validateFeedback({ ...base, description: '   ' }).errors.description).toContain('请描述')
    expect(validateFeedback({ ...base, description: '太短' }).ok).toBe(false)
    expect(validateFeedback({ ...base, description: '五个字以上' }).ok).toBe(true)
    expect(validateFeedback({ ...base, description: 'x'.repeat(1001) }).ok).toBe(false)
  })

  it('校验标题与联系方式长度', () => {
    expect(validateFeedback({ ...base, title: 'x'.repeat(61) }).ok).toBe(false)
    expect(validateFeedback({ ...base, contact: 'x'.repeat(101) }).ok).toBe(false)
  })

  it('生成包含表单与环境信息的纯文本报告', () => {
    const report = formatFeedbackReport(base, environment)
    expect(report).toContain('【Lunae 月月 · 问题反馈】')
    expect(report).toContain('类型：功能异常')
    expect(report).toContain('问题页面：日历')
    expect(report).toContain('切换月份后记录消失')
    expect(report).toContain('me@example.com')
    expect(report).toContain('应用版本：1.1.0')
    expect(report).toContain('浏览器：Chrome 158')
    expect(report).toContain('—— 环境信息')
    expect(report).toContain('不会自动上传')
  })

  it('关闭环境信息后不包含诊断字段', () => {
    const report = formatFeedbackReport({ ...base, includeDiagnostics: false }, environment)
    expect(report).toContain('环境信息：未附加')
    expect(report).not.toContain('应用版本：1.1.0')
    expect(report).not.toContain('浏览器：Chrome 158')
  })

  it('只使用已知字段，不泄露额外数据', () => {
    const withSensitiveExtra = {
      ...base,
      note: '腹痛、经期第二天、体温 36.5',
      symptoms: ['cramps'],
    } as unknown as FeedbackDraft
    const report = formatFeedbackReport(withSensitiveExtra, environment)
    expect(report).not.toContain('腹痛')
    expect(report).not.toContain('36.5')
    expect(report).not.toContain('cramps')
  })

  it('类型标签与文件名稳定', () => {
    expect(feedbackTypeLabel('display')).toBe('界面显示')
    expect(feedbackTypeLabel('suggestion')).toBe('使用建议')
    expect(feedbackFilename(new Date(2026, 11, 14, 10, 5))).toBe('lunae-feedback-2026-12-14-1005.txt')
  })
})
