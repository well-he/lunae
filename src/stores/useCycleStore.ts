import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type {
  Cycle,
  DayLog,
  DischargeId,
  Flow,
  Goal,
  MoodId,
  Pain,
  Prediction,
  ReminderSettings,
  Settings,
  SymptomId,
} from '@/domain/types'
import { defaultSettings, emptyDayLog } from '@/domain/defaults'
import { analyzeCycles, buildDayContexts, getDateContext, predictCycle } from '@/domain/prediction'
import {
  backfillPeriodOn,
  endPeriodOn,
  normalizeCycles,
  periodDaysSet,
  removePeriodDay,
  startPeriodOn,
} from '@/domain/periods'
import { buildStats } from '@/domain/stats'
import { buildInAppReminders } from '@/domain/reminders'
import { dailyTip } from '@/domain/tips'
import { sanitizeLog, sanitizeSettings, type SanitizedVault } from '@/domain/validation'
import * as repository from '@/data/repository'
import { getKey } from '@/data/crypto'
import { todayISO, type ISODate } from '@/lib/date'
import { createDemoVault } from '@/data/demo'

export function logHasContent(log: DayLog | null | undefined): boolean {
  if (!log) return false
  return Boolean(
    log.flow !== undefined ||
      log.pain !== undefined ||
      log.symptoms.length ||
      log.moods.length ||
      log.discharge !== undefined ||
      log.temperature !== undefined ||
      log.weight !== undefined ||
      log.intimacy?.had ||
      log.meds?.length ||
      log.note,
  )
}

function cycleSignature(cycles: readonly Cycle[]): string {
  return cycles.map((c) => `${c.id}:${c.startDate}:${c.endDate ?? ''}`).join('|')
}

export const useCycleStore = defineStore('cycle', () => {
  const settings = ref<Settings>(defaultSettings())
  const cycles = ref<Cycle[]>([])
  const logs = ref<Record<string, DayLog>>({})
  const today = ref<ISODate>(todayISO())
  const ready = ref(false)
  const corruptCount = ref(0)
  const storageError = ref<string | null>(null)

  let initPromise: Promise<void> | null = null

  const logList = computed(() =>
    Object.values(logs.value).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
  )
  const todayLog = computed<DayLog | null>(() => logs.value[today.value] ?? null)
  const prediction = computed<Prediction>(() => predictCycle(cycles.value, settings.value, today.value))
  const analysis = computed(() => analyzeCycles(cycles.value, settings.value, today.value))
  const todayContext = computed(() =>
    getDateContext(today.value, cycles.value, prediction.value, today.value),
  )
  const tip = computed(() => dailyTip(prediction.value.phase, today.value, settings.value.goal))
  const reminders = computed(() =>
    buildInAppReminders({
      settings: settings.value,
      prediction: prediction.value,
      today: today.value,
      now: new Date(),
      hasLogToday: logHasContent(todayLog.value),
      logCount: logList.value.length,
      lastBackupAt: settings.value.lastBackupAt,
    }),
  )
  const stats = computed(() => buildStats(cycles.value, logList.value, settings.value, today.value))
  const periodDays = computed(() => periodDaysSet(cycles.value, today.value))
  const hasData = computed(() => cycles.value.length > 0 || logList.value.length > 0)
  const hasBackup = computed(() => Boolean(settings.value.lastBackupAt))

  const dayContextsFor = (from: ISODate, to: ISODate) =>
    buildDayContexts(cycles.value, prediction.value, from, to, today.value)

  async function init(): Promise<void> {
    if (ready.value) return
    if (initPromise) return initPromise
    initPromise = (async () => {
      try {
        // 先确认本地加密密钥可用，避免在不支持 Web Crypto 的环境里静默失败
        await getKey()
        const loaded = await repository.loadVault()
        settings.value = sanitizeSettings(loaded.settings ?? defaultSettings())
        cycles.value = normalizeCycles(loaded.cycles, today.value)
        logs.value = Object.fromEntries(loaded.logs.map((log) => [log.date, log]))
        corruptCount.value = loaded.corrupt
      } catch (error) {
        storageError.value =
          error instanceof Error ? error.message : '本地数据读取失败，请检查浏览器存储权限'
        settings.value = defaultSettings()
        cycles.value = []
        logs.value = {}
      } finally {
        ready.value = true
      }
    })()
    return initPromise
  }

  function refreshToday(): void {
    const now = todayISO()
    if (now !== today.value) today.value = now
  }

  async function persistSettings(patch: Partial<Settings> = {}): Promise<void> {
    const merged = sanitizeSettings({
      ...settings.value,
      ...patch,
      reminders: { ...settings.value.reminders, ...(patch.reminders ?? {}) },
      updatedAt: Date.now(),
    })
    settings.value = merged
    await repository.saveSettings(merged)
  }

  async function updateReminders(patch: Partial<ReminderSettings>): Promise<void> {
    await persistSettings({ reminders: { ...settings.value.reminders, ...patch } })
  }

  async function completeOnboarding(input: {
    goal: Goal
    avgCycle: number
    periodLength: number
    lutealLength?: number
    lastPeriodStart: ISODate | null
    reminders?: Partial<ReminderSettings>
  }): Promise<void> {
    const next = sanitizeSettings({
      ...settings.value,
      onboarded: true,
      consentedAt: new Date().toISOString(),
      goal: input.goal,
      avgCycle: input.avgCycle,
      periodLength: input.periodLength,
      lutealLength: input.lutealLength ?? settings.value.lutealLength,
      reminders: { ...settings.value.reminders, ...(input.reminders ?? {}) },
      updatedAt: Date.now(),
    })
    let nextCycles = cycles.value
    if (input.lastPeriodStart) {
      nextCycles = startPeriodOn(cycles.value, input.lastPeriodStart, {
        today: today.value,
        periodLength: next.periodLength,
      })
    }
    settings.value = next
    cycles.value = nextCycles
    await repository.saveSettings(next)
    await repository.saveCycles(nextCycles)
  }

  async function commitCycles(next: Cycle[]): Promise<boolean> {
    const normalized = normalizeCycles(next, today.value)
    if (cycleSignature(normalized) === cycleSignature(cycles.value)) return false
    cycles.value = normalized
    await repository.saveCycles(normalized)
    return true
  }

  async function startPeriod(date: ISODate = today.value): Promise<boolean> {
    const next = startPeriodOn(cycles.value, date, {
      today: today.value,
      periodLength: settings.value.periodLength,
    })
    return commitCycles(next)
  }

  async function endPeriod(date: ISODate = today.value): Promise<boolean> {
    const result = endPeriodOn(cycles.value, date, today.value)
    if (!result.changed) return false
    return commitCycles(result.cycles)
  }

  async function removePeriodDate(date: ISODate): Promise<boolean> {
    const result = removePeriodDay(cycles.value, date, today.value)
    if (!result.changed) return false
    return commitCycles(result.cycles)
  }

  async function backfillPeriod(dates: ISODate[]): Promise<boolean> {
    const result = backfillPeriodOn(cycles.value, dates, {
      today: today.value,
      periodLength: settings.value.periodLength,
    })
    if (!result.changed) return false
    return commitCycles(result.cycles)
  }

  async function deleteCycle(id: string): Promise<boolean> {
    const next = cycles.value.filter((cycle) => cycle.id !== id)
    if (next.length === cycles.value.length) return false
    return commitCycles(next)
  }

  function nextLogNumber(): number {
    return Date.now()
  }

  async function saveLog(input: DayLog): Promise<DayLog> {
    const existing = logs.value[input.date]
    const sanitized = sanitizeLog({
      ...existing,
      ...input,
      id: input.date,
      date: input.date,
      createdAt: existing?.createdAt ?? input.createdAt ?? nextLogNumber(),
      updatedAt: Date.now(),
    })
    if (!sanitized) throw new Error('记录内容无法保存')
    logs.value = { ...logs.value, [sanitized.date]: sanitized }
    await repository.saveLog(sanitized)
    return sanitized
  }

  async function updateLog(date: ISODate, patch: Partial<DayLog>): Promise<DayLog> {
    const base = logs.value[date] ?? emptyDayLog(date)
    return saveLog({ ...base, ...patch, date, id: date })
  }

  async function saveTodayLog(patch: Partial<DayLog>): Promise<DayLog> {
    return updateLog(today.value, patch)
  }

  async function setTodayMood(mood: MoodId): Promise<void> {
    const current = logs.value[today.value]
    const moods = current?.moods ?? []
    const nextMoods = moods.includes(mood) ? moods.filter((m) => m !== mood) : [...moods, mood]
    await saveTodayLog({ moods: nextMoods })
  }

  async function setTodayFlow(flow: Flow): Promise<void> {
    await saveTodayLog({ flow })
  }

  async function setTodayPain(pain: Pain): Promise<void> {
    await saveTodayLog({ pain })
  }

  async function toggleTodaySymptom(symptom: SymptomId): Promise<void> {
    const current = logs.value[today.value]
    const symptoms = current?.symptoms ?? []
    const next = symptoms.includes(symptom)
      ? symptoms.filter((s) => s !== symptom)
      : [...symptoms, symptom]
    await saveTodayLog({ symptoms: next })
  }

  async function setTodayDischarge(discharge: DischargeId | undefined): Promise<void> {
    await saveTodayLog({ discharge })
  }

  async function deleteLog(date: ISODate): Promise<void> {
    if (!logs.value[date]) return
    const next = { ...logs.value }
    delete next[date]
    logs.value = next
    await repository.deleteLog(date)
  }

  async function markBackupDone(): Promise<void> {
    await persistSettings({ lastBackupAt: new Date().toISOString() })
  }

  async function replaceAll(vault: SanitizedVault): Promise<void> {
    const normalized = normalizeCycles(vault.cycles, today.value)
    await repository.replaceVault({ ...vault, cycles: normalized })
    settings.value = sanitizeSettings(vault.settings)
    cycles.value = normalized
    logs.value = Object.fromEntries(vault.logs.map((log) => [log.date, log]))
    today.value = todayISO()
  }

  async function wipeAll(): Promise<void> {
    await repository.clearVault()
    settings.value = defaultSettings()
    cycles.value = []
    logs.value = {}
    today.value = todayISO()
    corruptCount.value = 0
  }

  /** 仅开发环境：载入演示数据，方便预览与截图 */
  async function seedDemo(): Promise<void> {
    if (!import.meta.env.DEV) return
    const demo = createDemoVault(today.value)
    await replaceAll(demo)
    await persistSettings({ onboarded: true, consentedAt: new Date().toISOString() })
  }

  return {
    // state
    settings,
    cycles,
    logs,
    today,
    ready,
    corruptCount,
    storageError,
    // getters
    logList,
    todayLog,
    prediction,
    analysis,
    todayContext,
    tip,
    reminders,
    stats,
    periodDays,
    hasData,
    hasBackup,
    dayContextsFor,
    // actions
    init,
    refreshToday,
    persistSettings,
    updateReminders,
    completeOnboarding,
    startPeriod,
    endPeriod,
    removePeriodDate,
    backfillPeriod,
    deleteCycle,
    saveLog,
    updateLog,
    saveTodayLog,
    setTodayMood,
    setTodayFlow,
    setTodayPain,
    toggleTodaySymptom,
    setTodayDischarge,
    deleteLog,
    markBackupDone,
    replaceAll,
    wipeAll,
    seedDemo,
  }
})
