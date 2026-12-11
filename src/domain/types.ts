import type { ISODate } from '@/lib/date'

/** 使用目的：影响文案与排卵期强调程度 */
export type Goal = 'track' | 'conceive' | 'contraception' | 'health'

export type ThemeId = 'sakura' | 'lavender' | 'milktea' | 'night'

export type DarkModePref = 'auto' | 'light' | 'dark'

/** 经量：1 少 / 2 中 / 3 多 / 4 很多 */
export type Flow = 1 | 2 | 3 | 4

/** 痛经：0 无 ~ 4 剧烈 */
export type Pain = 0 | 1 | 2 | 3 | 4

export type SymptomId =
  | 'cramps'
  | 'backache'
  | 'headache'
  | 'breast'
  | 'nausea'
  | 'fatigue'
  | 'acne'
  | 'insomnia'
  | 'bloating'
  | 'diarrhea'
  | 'constipation'
  | 'dizziness'

export type MoodId = 'happy' | 'calm' | 'anxious' | 'irritable' | 'low' | 'sensitive'

export type DischargeId = 'none' | 'little' | 'stretchy' | 'cloudy' | 'thick'

export interface Cycle {
  id: string
  /** 经期第一天 */
  startDate: ISODate
  /** 经期最后一天；null 表示仍在经期中 */
  endDate: ISODate | null
  note?: string
  createdAt: number
  updatedAt: number
}

export interface Intimacy {
  had: boolean
  /** null 表示未记录 */
  protected: boolean | null
}

export interface DayLog {
  id: string
  date: ISODate
  flow?: Flow
  pain?: Pain
  symptoms: SymptomId[]
  moods: MoodId[]
  discharge?: DischargeId
  /** 基础体温 ℃ */
  temperature?: number
  /** 体重 kg */
  weight?: number
  intimacy?: Intimacy
  meds?: string[]
  note?: string
  createdAt: number
  updatedAt: number
}

export interface ReminderSettings {
  /** 经期将至（预测日前 1–3 天） */
  periodSoon: boolean
  /** 排卵日当天 */
  ovulation: boolean
  /** 经期结束确认 */
  periodEnd: boolean
  /** 每日记录提醒 */
  dailyLog: boolean
  dailyLogTime: string
  /** 服药提醒 */
  pill: boolean
  pillTime: string
  /** 隐私通知：锁屏 / 通知不出现敏感词 */
  privacyMode: boolean
}

export interface Settings {
  version: 1
  onboarded: boolean
  consentedAt: string | null
  goal: Goal
  avgCycle: number
  periodLength: number
  lutealLength: number
  theme: ThemeId
  darkMode: DarkModePref
  /** 字号缩放：1 = 标准 */
  fontScale: number
  reminders: ReminderSettings
  lastBackupAt: string | null
  createdAt: number
  updatedAt: number
}

export interface AppData {
  settings: Settings
  cycles: Cycle[]
  logs: DayLog[]
}

export type Phase = 'menstrual' | 'follicular' | 'fertile' | 'ovulation' | 'luteal' | 'unknown'

export type PredictionBasis = 'history' | 'default' | 'none'

export interface Prediction {
  basis: PredictionBasis
  cycleLength: number
  periodLength: number
  lutealLength: number
  irregular: boolean
  stdDev: number
  /** 参与预测的完整周期数（近 6 个） */
  sampleSize: number
  lastStart: ISODate | null
  /** 下次经期开始日（可能已过去，表示推迟） */
  nextStart: ISODate | null
  nextEnd: ISODate | null
  nextStartMin: ISODate | null
  nextStartMax: ISODate | null
  /** 下一次排卵日（>= 今天） */
  ovulation: ISODate | null
  /** 当前周期内的排卵日（可能已过去） */
  ovulationInCycle: ISODate | null
  fertileStart: ISODate | null
  fertileEnd: ISODate | null
  /** 当前周期第几天（1 起） */
  cycleDay: number | null
  /** 距离下次经期：正数=还有 N 天，负数=推迟 N 天 */
  daysUntilNext: number | null
  daysLate: number
  phase: Phase
  isOnPeriod: boolean
  periodDay: number | null
  ongoingCycle: Cycle | null
}

export interface DateContext {
  cycleStart: ISODate | null
  cycleDay: number | null
  phase: Phase
  periodDay: number | null
  isPeriod: boolean
  predictedPeriod: boolean
  isOvulation: boolean
  isFertile: boolean
}
