import type { Cycle, DayLog, Phase, Settings } from './types'
import { diffDays, todayISO, type ISODate } from '@/lib/date'
import { buildDayContexts, predictCycle } from './prediction'
import { effectiveEnd, sortCycles } from './periods'
import { MOOD_OPTIONS, MOOD_VALENCE, symptomLabel } from './options'

export interface SeriesPoint {
  label: string
  startDate: ISODate
  value: number
}

export interface SymptomStat {
  id: string
  label: string
  count: number
  share: number
  dominantPhase: Phase | null
}

export interface MoodCount {
  id: string
  label: string
  emoji: string
  count: number
}

export type Regularity = 'regular' | 'slight' | 'irregular' | 'unknown'

export interface StatsSnapshot {
  totalCycles: number
  totalLogs: number
  trackedDays: number
  avgCycle: number
  avgPeriod: number
  minCycle: number | null
  maxCycle: number | null
  stdDev: number
  sampleSize: number
  regularity: Regularity
  cycleSeries: SeriesPoint[]
  periodSeries: SeriesPoint[]
  symptomTop: SymptomStat[]
  moodCounts: MoodCount[]
  painSeries: SeriesPoint[]
  moodSeries: SeriesPoint[]
  insights: string[]
  hasEnough: boolean
}

const monthLabelOf = (iso: ISODate) => `${Number(iso.slice(5, 7))}月`

const average = (values: number[]): number =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0

function stdDevOf(values: number[]): number {
  if (values.length < 2) return 0
  const avg = average(values)
  return Math.sqrt(values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length)
}

export function buildStats(
  cycles: readonly Cycle[],
  logs: readonly DayLog[],
  settings: Settings,
  today: ISODate = todayISO(),
): StatsSnapshot {
  const sorted = sortCycles(cycles).filter((c) => c.startDate <= today)
  const validLogs = logs.filter((log) => log.date <= today)
  const prediction = predictCycle(cycles, settings, today)

  const lengths: number[] = []
  const cycleSeries: SeriesPoint[] = []
  for (let i = 1; i < sorted.length; i += 1) {
    const length = diffDays(sorted[i - 1].startDate, sorted[i].startDate)
    if (length >= 15 && length <= 60) {
      lengths.push(length)
      cycleSeries.push({ label: monthLabelOf(sorted[i].startDate), startDate: sorted[i].startDate, value: length })
    }
  }

  const periodSeries: SeriesPoint[] = sorted
    .filter((c) => c.endDate)
    .map((c) => ({
      label: monthLabelOf(c.startDate),
      startDate: c.startDate,
      value: diffDays(c.startDate, c.endDate as ISODate) + 1,
    }))
    .filter((point) => point.value >= 1 && point.value <= 15)
    .slice(-12)

  const recentLengths = lengths.slice(-6)
  const avgCycle = recentLengths.length
    ? Math.round(average(recentLengths))
    : Math.round(settings.avgCycle)
  const avgPeriod = periodSeries.length
    ? Math.round(average(periodSeries.slice(-6).map((p) => p.value)) * 10) / 10
    : prediction.periodLength
  const stdDev = stdDevOf(recentLengths)
  const regularity: Regularity =
    recentLengths.length < 3 ? 'unknown' : stdDev <= 2 ? 'regular' : stdDev <= 7 ? 'slight' : 'irregular'

  const earliestLog = validLogs.reduce((min, log) => (log.date < min ? log.date : min), today)
  const earliest = sorted[0] && sorted[0].startDate < earliestLog ? sorted[0].startDate : earliestLog
  const contexts = buildDayContexts(sorted, prediction, earliest, today, today)

  const symptomCounts = new Map<string, number>()
  const symptomPhases = new Map<string, Partial<Record<Phase, number>>>()
  const moodCountsMap = new Map<string, number>()
  let trackedDays = 0
  for (const log of validLogs) {
    const hasContent =
      log.flow !== undefined ||
      log.pain !== undefined ||
      log.symptoms.length > 0 ||
      log.moods.length > 0 ||
      log.discharge !== undefined ||
      log.temperature !== undefined ||
      log.weight !== undefined ||
      log.intimacy?.had ||
      (log.meds?.length ?? 0) > 0 ||
      Boolean(log.note)
    if (hasContent) trackedDays += 1
    for (const symptom of log.symptoms) {
      symptomCounts.set(symptom, (symptomCounts.get(symptom) ?? 0) + 1)
      const phase = contexts.get(log.date)?.phase ?? 'unknown'
      const phases = symptomPhases.get(symptom) ?? {}
      phases[phase] = (phases[phase] ?? 0) + 1
      symptomPhases.set(symptom, phases)
    }
    for (const mood of log.moods) {
      moodCountsMap.set(mood, (moodCountsMap.get(mood) ?? 0) + 1)
    }
  }

  const topSymptomTotal = Math.max(1, ...Array.from(symptomCounts.values()))
  const symptomTop: SymptomStat[] = Array.from(symptomCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id, count]) => {
      const phases = symptomPhases.get(id) ?? {}
      const dominant = (Object.entries(phases) as [Phase, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
      return {
        id,
        label: symptomLabel(id),
        count,
        share: Math.round((count / topSymptomTotal) * 100),
        dominantPhase: dominant,
      }
    })

  const moodCounts: MoodCount[] = MOOD_OPTIONS.map((mood) => ({
    id: mood.id,
    label: mood.label,
    emoji: mood.emoji,
    count: moodCountsMap.get(mood.id) ?? 0,
  }))

  const painSeries: SeriesPoint[] = []
  const moodSeries: SeriesPoint[] = []
  const cyclesForSeries = sorted.slice(-12)
  cyclesForSeries.forEach((cycle, index) => {
    const next = cyclesForSeries[index + 1]
    const end = next
      ? next.startDate
      : (() => {
          const e = effectiveEnd(cycle, today)
          return diffDays(cycle.startDate, e) >= 0 ? e : today
        })()
    const inCycle = validLogs.filter((log) => log.date >= cycle.startDate && log.date <= end)
    const pains = inCycle.filter((log) => log.pain !== undefined).map((log) => log.pain as number)
    if (pains.length) {
      painSeries.push({
        label: monthLabelOf(cycle.startDate),
        startDate: cycle.startDate,
        value: Math.round(average(pains) * 10) / 10,
      })
    }
    const valences = inCycle.flatMap((log) => log.moods.map((m) => MOOD_VALENCE[m] ?? 3))
    if (valences.length) {
      moodSeries.push({
        label: monthLabelOf(cycle.startDate),
        startDate: cycle.startDate,
        value: Math.round(average(valences) * 10) / 10,
      })
    }
  })

  const insights: string[] = []
  if (lengths.length >= 2) {
    const delta = lengths[lengths.length - 1] - lengths[lengths.length - 2]
    if (Math.abs(delta) >= 1) {
      insights.push(
        `最近的周期比上一次${delta > 0 ? '长' : '短'}了 ${Math.abs(delta)} 天，${
          Math.abs(delta) <= 7 ? '属于常见波动。' : '波动偏大，可以留意一下作息和压力。'
        }`,
      )
    } else {
      insights.push('最近两个周期长度一致，身体节律很稳定。')
    }
  }
  if (regularity === 'irregular') {
    insights.push(`近 6 个周期的波动约 ±${Math.round(stdDev)} 天，预测区间会拉宽，仅供参考。`)
  } else if (regularity === 'regular') {
    insights.push('近 6 个周期波动很小，预测通常会比较准。')
  }
  if (symptomTop.length) {
    insights.push(`最常记录的是「${symptomTop[0].label}」，共 ${symptomTop[0].count} 次。`)
  }
  if (!validLogs.length) {
    insights.push('还没有每日记录，记下经量、痛经和心情，报告中会更有参考价值。')
  }

  return {
    totalCycles: sorted.length,
    totalLogs: validLogs.length,
    trackedDays,
    avgCycle,
    avgPeriod,
    minCycle: recentLengths.length ? Math.min(...recentLengths) : null,
    maxCycle: recentLengths.length ? Math.max(...recentLengths) : null,
    stdDev: Math.round(stdDev * 10) / 10,
    sampleSize: recentLengths.length,
    regularity,
    cycleSeries: cycleSeries.slice(-12),
    periodSeries,
    symptomTop,
    moodCounts,
    painSeries,
    moodSeries,
    insights,
    hasEnough: lengths.length > 0 || validLogs.length >= 3,
  }
}
