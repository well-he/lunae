import type {
  Cycle,
  DarkModePref,
  DayLog,
  DischargeId,
  Flow,
  Goal,
  Intimacy,
  MoodId,
  Pain,
  Settings,
  SymptomId,
  ThemeId,
} from '@/domain/types'
import { defaultSettings, DEFAULT_REMINDERS } from '@/domain/defaults'
import { isValidISO, type ISODate } from '@/lib/date'
import { clamp, newId } from '@/lib/utils'
import { MOOD_OPTIONS, DISCHARGE_OPTIONS, SYMPTOM_OPTIONS } from '@/domain/options'

type Dict = Record<string, unknown>

const isRecord = (value: unknown): value is Dict =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asNumber = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback

const asBoolean = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback

const asString = (value: unknown, fallback = '', maxLength = 500): string =>
  typeof value === 'string' ? value.slice(0, maxLength) : fallback

const asISODate = (value: unknown): ISODate | null => (isValidISO(value) ? value : null)

function asEnum<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null
}

const GOALS: readonly Goal[] = ['track', 'conceive', 'contraception', 'health']
const THEMES: readonly ThemeId[] = ['sakura', 'lavender', 'milktea', 'night']
const DARK_MODES: readonly DarkModePref[] = ['auto', 'light', 'dark']
const MOOD_IDS = MOOD_OPTIONS.map((m) => m.id) as readonly MoodId[]
const SYMPTOM_IDS = SYMPTOM_OPTIONS.map((s) => s.id) as readonly SymptomId[]
const DISCHARGE_IDS = DISCHARGE_OPTIONS.map((d) => d.id) as readonly DischargeId[]

const isValidTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

export function sanitizeTime(value: unknown, fallback: string): string {
  return isValidTime(value) ? value : fallback
}

export function sanitizeSettings(input: unknown): Settings {
  const base = defaultSettings()
  if (!isRecord(input)) return base

  const rawReminders = isRecord(input.reminders) ? input.reminders : {}
  const reminders = {
    periodSoon: asBoolean(rawReminders.periodSoon, DEFAULT_REMINDERS.periodSoon),
    ovulation: asBoolean(rawReminders.ovulation, DEFAULT_REMINDERS.ovulation),
    periodEnd: asBoolean(rawReminders.periodEnd, DEFAULT_REMINDERS.periodEnd),
    dailyLog: asBoolean(rawReminders.dailyLog, DEFAULT_REMINDERS.dailyLog),
    dailyLogTime: sanitizeTime(rawReminders.dailyLogTime, DEFAULT_REMINDERS.dailyLogTime),
    pill: asBoolean(rawReminders.pill, DEFAULT_REMINDERS.pill),
    pillTime: sanitizeTime(rawReminders.pillTime, DEFAULT_REMINDERS.pillTime),
    privacyMode: asBoolean(rawReminders.privacyMode, DEFAULT_REMINDERS.privacyMode),
  }

  return {
    version: 1,
    onboarded: asBoolean(input.onboarded, false),
    consentedAt: typeof input.consentedAt === 'string' ? input.consentedAt : null,
    goal: asEnum(input.goal, GOALS) ?? base.goal,
    avgCycle: Math.round(asNumber(input.avgCycle, base.avgCycle, 20, 45)),
    periodLength: Math.round(asNumber(input.periodLength, base.periodLength, 1, 15)),
    lutealLength: Math.round(asNumber(input.lutealLength, base.lutealLength, 9, 18)),
    theme: asEnum(input.theme, THEMES) ?? base.theme,
    darkMode: asEnum(input.darkMode, DARK_MODES) ?? base.darkMode,
    fontScale: Math.round(asNumber(input.fontScale, 1, 0.9, 1.2) * 20) / 20,
    reminders,
    lastBackupAt: typeof input.lastBackupAt === 'string' ? input.lastBackupAt : null,
    createdAt: typeof input.createdAt === 'number' ? input.createdAt : base.createdAt,
    updatedAt: typeof input.updatedAt === 'number' ? input.updatedAt : base.updatedAt,
  }
}

export function sanitizeCycle(input: unknown): Cycle | null {
  if (!isRecord(input)) return null
  const startDate = asISODate(input.startDate)
  if (!startDate) return null
  const endDate = input.endDate === null ? null : asISODate(input.endDate)
  const safeEnd = endDate && endDate >= startDate ? endDate : endDate === null ? null : startDate
  return {
    id: asString(input.id, '', 80) || newId(),
    startDate,
    endDate: safeEnd,
    createdAt: typeof input.createdAt === 'number' ? input.createdAt : Date.now(),
    updatedAt: typeof input.updatedAt === 'number' ? input.updatedAt : Date.now(),
  }
}

function sanitizeIntimacy(input: unknown): Intimacy | undefined {
  if (!isRecord(input)) return undefined
  if (typeof input.had !== 'boolean') return undefined
  return {
    had: input.had,
    protected:
      input.protected === true || input.protected === false
        ? input.protected
        : null,
  }
}

export function sanitizeLog(input: unknown): DayLog | null {
  if (!isRecord(input)) return null
  const date = asISODate(input.date) ?? (typeof input.id === 'string' && isValidISO(input.id) ? input.id : null)
  if (!date) return null

  const flow =
    typeof input.flow === 'number' && input.flow >= 1 && input.flow <= 4
      ? (Math.round(input.flow) as Flow)
      : undefined
  const pain =
    typeof input.pain === 'number' && input.pain >= 0 && input.pain <= 4
      ? (Math.round(input.pain) as Pain)
      : undefined
  const symptoms = Array.isArray(input.symptoms)
    ? Array.from(new Set(input.symptoms.filter((s): s is SymptomId => typeof s === 'string' && (SYMPTOM_IDS as readonly string[]).includes(s))))
    : []
  const moods = Array.isArray(input.moods)
    ? Array.from(new Set(input.moods.filter((m): m is MoodId => typeof m === 'string' && (MOOD_IDS as readonly string[]).includes(m))))
    : []
  const discharge = asEnum(input.discharge, DISCHARGE_IDS) ?? undefined
  const temperature =
    typeof input.temperature === 'number' && input.temperature >= 34 && input.temperature <= 42
      ? Math.round(input.temperature * 10) / 10
      : undefined
  const weight =
    typeof input.weight === 'number' && input.weight >= 25 && input.weight <= 250
      ? Math.round(input.weight * 10) / 10
      : undefined
  const meds = Array.isArray(input.meds)
    ? input.meds.filter((m): m is string => typeof m === 'string').map((m) => m.slice(0, 20)).slice(0, 5)
    : []

  return {
    id: date,
    date,
    flow,
    pain,
    symptoms,
    moods,
    discharge,
    temperature,
    weight,
    intimacy: sanitizeIntimacy(input.intimacy),
    meds: meds.length ? meds : undefined,
    note: asString(input.note, '', 200) || undefined,
    createdAt: typeof input.createdAt === 'number' ? input.createdAt : Date.now(),
    updatedAt: typeof input.updatedAt === 'number' ? input.updatedAt : Date.now(),
  }
}

export interface SanitizedVault {
  settings: Settings
  cycles: Cycle[]
  logs: DayLog[]
}

export function sanitizeVault(input: unknown): SanitizedVault | null {
  if (!isRecord(input)) return null
  const settings = sanitizeSettings(input.settings)
  const cycles = Array.isArray(input.cycles)
    ? input.cycles.map(sanitizeCycle).filter((c): c is Cycle => Boolean(c))
    : []
  const logs = Array.isArray(input.logs)
    ? input.logs.map(sanitizeLog).filter((l): l is DayLog => Boolean(l))
    : []
  const uniqueLogs = new Map<string, DayLog>()
  for (const log of logs) uniqueLogs.set(log.date, log)
  return { settings, cycles, logs: Array.from(uniqueLogs.values()).sort((a, b) => (a.date < b.date ? -1 : 1)) }
}
