import type { Goal, ThemeId } from './types'

export interface Choice<T> {
  value: T
  label: string
  emoji?: string
  hint?: string
}

export const FLOW_OPTIONS: Choice<1 | 2 | 3 | 4>[] = [
  { value: 1, label: '少', hint: '点滴 / 少量' },
  { value: 2, label: '中', hint: '正常' },
  { value: 3, label: '多', hint: '需要勤换' },
  { value: 4, label: '很多', hint: '量大' },
]

export const PAIN_OPTIONS: Choice<0 | 1 | 2 | 3 | 4>[] = [
  { value: 0, label: '无', emoji: '😊' },
  { value: 1, label: '轻微', emoji: '🙂' },
  { value: 2, label: '中度', emoji: '😐' },
  { value: 3, label: '较重', emoji: '😣' },
  { value: 4, label: '剧烈', emoji: '😖' },
]

export const SYMPTOM_OPTIONS = [
  { id: 'cramps', label: '腹痛' },
  { id: 'backache', label: '腰酸' },
  { id: 'headache', label: '头痛' },
  { id: 'breast', label: '乳房胀痛' },
  { id: 'nausea', label: '恶心' },
  { id: 'fatigue', label: '疲倦' },
  { id: 'acne', label: '长痘' },
  { id: 'insomnia', label: '失眠' },
  { id: 'bloating', label: '腹胀' },
  { id: 'diarrhea', label: '腹泻' },
  { id: 'constipation', label: '便秘' },
  { id: 'dizziness', label: '头晕' },
] as const

export const MOOD_OPTIONS = [
  { id: 'happy', label: '开心', emoji: '😊' },
  { id: 'calm', label: '平静', emoji: '😌' },
  { id: 'anxious', label: '焦虑', emoji: '😟' },
  { id: 'irritable', label: '易怒', emoji: '😤' },
  { id: 'low', label: '低落', emoji: '😔' },
  { id: 'sensitive', label: '敏感', emoji: '🥺' },
] as const

export const DISCHARGE_OPTIONS = [
  { id: 'none', label: '无' },
  { id: 'little', label: '少量' },
  { id: 'stretchy', label: '拉丝' },
  { id: 'cloudy', label: '浑浊' },
  { id: 'thick', label: '浓稠' },
] as const

export const MED_OPTIONS = ['止痛药', '避孕药', '中药', '其他'] as const

export const GOAL_OPTIONS: { id: Goal; title: string; desc: string; emoji: string }[] = [
  { id: 'track', title: '记录经期', desc: '了解自己的节律，提前做好准备', emoji: '🌸' },
  { id: 'conceive', title: '备孕中', desc: '更关注排卵日与易孕期', emoji: '🌱' },
  { id: 'contraception', title: '关注避孕', desc: '看清周期，但不作为避孕依据', emoji: '🛡️' },
  { id: 'health', title: '关注健康', desc: '记录症状与情绪，就医时更清楚', emoji: '🫶' },
]

export const THEME_OPTIONS: {
  id: ThemeId
  label: string
  desc: string
  swatches: [string, string, string]
  dark?: boolean
}[] = [
  { id: 'sakura', label: '樱花粉', desc: '温柔玫瑰', swatches: ['#F47C9B', '#FFE4EC', '#FFF8FA'] },
  { id: 'lavender', label: '薰衣草紫', desc: '安静治愈', swatches: ['#9B7FD4', '#EDE6FB', '#FAF8FF'] },
  { id: 'milktea', label: '奶茶杏', desc: '软糯暖意', swatches: ['#D99A6C', '#FBEBDD', '#FFFBF6'] },
  { id: 'night', label: '深夜模式', desc: '关灯也安心', swatches: ['#F06A92', '#3A2731', '#171219'], dark: true },
]

export const GOAL_LABEL: Record<Goal, string> = {
  track: '记录经期',
  conceive: '备孕中',
  contraception: '关注避孕',
  health: '关注健康',
}

export function flowLabel(value?: number | null): string {
  return FLOW_OPTIONS.find((o) => o.value === value)?.label ?? '—'
}

export function painLabel(value?: number | null): string {
  if (value === undefined || value === null) return '—'
  return PAIN_OPTIONS.find((o) => o.value === value)?.label ?? '—'
}

export function symptomLabel(id: string): string {
  return SYMPTOM_OPTIONS.find((o) => o.id === id)?.label ?? id
}

export function moodLabel(id: string): string {
  return MOOD_OPTIONS.find((o) => o.id === id)?.label ?? id
}

export function moodEmoji(id: string): string {
  return MOOD_OPTIONS.find((o) => o.id === id)?.emoji ?? '🙂'
}

export function dischargeLabel(id?: string | null): string {
  return DISCHARGE_OPTIONS.find((o) => o.id === id)?.label ?? '—'
}

/** 情绪效价，用于统计趋势（1 低落 → 5 开心） */
export const MOOD_VALENCE: Record<string, number> = {
  happy: 5,
  calm: 4,
  sensitive: 3,
  anxious: 2.5,
  irritable: 2,
  low: 1.5,
}
