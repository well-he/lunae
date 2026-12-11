import type {
  Cycle,
  DateContext,
  Phase,
  Prediction,
  PredictionBasis,
  Settings,
} from './types'
import { addDays, diffDays, eachDay, minISO, todayISO, type ISODate } from '@/lib/date'
import { clamp } from '@/lib/utils'
import { ONGOING_DISPLAY_CAP, effectiveEnd, periodDaysSet, sortCycles } from './periods'

const MIN_CYCLE_DAYS = 15
const MAX_CYCLE_DAYS = 60
const LUTEAL_MIN = 9
const LUTEAL_MAX = 18
/** 近期权重更高：最近 6 个周期的权重为 1..6 */
const MAX_SAMPLES = 6

export interface CycleAnalysis {
  lengths: number[]
  /** 用于预测的周期长度（≥3 个长度时用加权平均，否则用设置值） */
  cycleLength: number
  simpleCycleLength: number
  stdDev: number
  sampleSize: number
  periodLengths: number[]
  periodLength: number
  irregular: boolean
  basis: Exclude<PredictionBasis, 'none'>
}

function weightedMean(values: readonly number[]): number {
  if (!values.length) return 0
  let numerator = 0
  let denominator = 0
  values.forEach((value, index) => {
    const weight = index + 1
    numerator += value * weight
    denominator += weight
  })
  return denominator ? numerator / denominator : 0
}

function mean(values: readonly number[]): number {
  if (!values.length) return 0
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

function populationStdDev(values: readonly number[]): number {
  if (values.length < 2) return 0
  const avg = mean(values)
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

export function analyzeCycles(
  cycles: readonly Cycle[],
  settings: Settings,
  today: ISODate = todayISO(),
): CycleAnalysis {
  const sorted = sortCycles(cycles).filter((c) => c.startDate <= today)
  const lengths: number[] = []
  for (let i = 1; i < sorted.length; i += 1) {
    const length = diffDays(sorted[i - 1].startDate, sorted[i].startDate)
    if (length >= MIN_CYCLE_DAYS && length <= MAX_CYCLE_DAYS) lengths.push(length)
  }
  const recent = lengths.slice(-MAX_SAMPLES)
  const sampleSize = recent.length
  const stdDev = recent.length >= 3 ? populationStdDev(recent) : 0
  const basis: CycleAnalysis['basis'] = sampleSize >= 3 ? 'history' : 'default'
  const cycleLength =
    basis === 'history'
      ? clamp(Math.round(weightedMean(recent)), MIN_CYCLE_DAYS, MAX_CYCLE_DAYS)
      : clamp(Math.round(settings.avgCycle), 20, 45)

  const periodLengths = sorted
    .filter((c) => c.endDate)
    .map((c) => diffDays(c.startDate, c.endDate as ISODate) + 1)
    .filter((length) => length >= 1 && length <= 15)
    .slice(-MAX_SAMPLES)
  const periodLength = periodLengths.length
    ? clamp(Math.round(weightedMean(periodLengths)), 1, 15)
    : clamp(Math.round(settings.periodLength), 1, 15)

  return {
    lengths,
    cycleLength,
    simpleCycleLength: recent.length ? Math.round(mean(recent)) : cycleLength,
    stdDev,
    sampleSize,
    periodLengths,
    periodLength,
    irregular: basis === 'history' && stdDev > 7,
    basis,
  }
}

export function predictedCycleLength(cycles: readonly Cycle[], settings: Settings): number {
  return analyzeCycles(cycles, settings).cycleLength
}

export function predictCycle(
  cycles: readonly Cycle[],
  settings: Settings,
  today: ISODate = todayISO(),
): Prediction {
  const analysis = analyzeCycles(cycles, settings, today)
  const lutealLength = clamp(Math.round(settings.lutealLength), LUTEAL_MIN, LUTEAL_MAX)
  const sorted = sortCycles(cycles).filter((c) => c.startDate <= today)
  const last = sorted[sorted.length - 1] ?? null

  const base = {
    cycleLength: analysis.cycleLength,
    periodLength: analysis.periodLength,
    lutealLength,
    irregular: analysis.irregular,
    stdDev: analysis.stdDev,
    sampleSize: analysis.sampleSize,
  }

  if (!last) {
    return {
      ...base,
      basis: 'none',
      lastStart: null,
      nextStart: null,
      nextEnd: null,
      nextStartMin: null,
      nextStartMax: null,
      ovulation: null,
      ovulationInCycle: null,
      fertileStart: null,
      fertileEnd: null,
      cycleDay: null,
      daysUntilNext: null,
      daysLate: 0,
      phase: 'unknown',
      isOnPeriod: false,
      periodDay: null,
      ongoingCycle: null,
    }
  }

  const lastStart = last.startDate
  const nextStart = addDays(lastStart, analysis.cycleLength)
  const nextEnd = addDays(nextStart, analysis.periodLength - 1)
  const cycleDay = diffDays(lastStart, today) + 1
  const lastEnd = effectiveEnd(last, today)
  const isOnPeriod = today >= lastStart && today <= lastEnd && cycleDay <= ONGOING_DISPLAY_CAP
  const periodDay = isOnPeriod ? cycleDay : null

  const ovulationInCycle = addDays(lastStart, analysis.cycleLength - lutealLength)
  let ovulation = ovulationInCycle
  for (let i = 0; i < 24 && ovulation < today; i += 1) {
    ovulation = addDays(ovulation, analysis.cycleLength)
  }
  const fertileStart = addDays(ovulation, -5)
  const fertileEnd = addDays(ovulation, 1)
  const currentFertileStart = addDays(ovulationInCycle, -5)
  const currentFertileEnd = addDays(ovulationInCycle, 1)

  let phase: Phase
  if (isOnPeriod) {
    phase = 'menstrual'
  } else if (today >= currentFertileStart && today <= currentFertileEnd) {
    phase = today === ovulationInCycle ? 'ovulation' : 'fertile'
  } else if (cycleDay > analysis.cycleLength - lutealLength) {
    phase = 'luteal'
  } else {
    phase = 'follicular'
  }

  const daysUntilNext = diffDays(today, nextStart)
  const daysLate = daysUntilNext < 0 ? -daysUntilNext : 0
  const spread = analysis.irregular ? Math.max(1, Math.round(analysis.stdDev)) : 0
  const basis: PredictionBasis = analysis.basis

  return {
    ...base,
    basis,
    lastStart,
    nextStart,
    nextEnd,
    nextStartMin: spread ? addDays(nextStart, -spread) : null,
    nextStartMax: spread ? addDays(nextStart, spread) : null,
    ovulation,
    ovulationInCycle,
    fertileStart,
    fertileEnd,
    cycleDay,
    daysUntilNext,
    daysLate,
    phase,
    isOnPeriod,
    periodDay,
    ongoingCycle: last.endDate === null ? last : null,
  }
}

/** 从预测的下次经期开始，向后生成若干个周期开始日（用于日历标记） */
export function projectedCycleStarts(
  prediction: Prediction,
  from: ISODate,
  to: ISODate,
  maxCount = 48,
): ISODate[] {
  if (!prediction.nextStart || !prediction.cycleLength) return []
  const out: ISODate[] = []
  let cursor = prediction.nextStart
  if (cursor < from) {
    const steps = Math.ceil(diffDays(cursor, from) / prediction.cycleLength)
    cursor = addDays(cursor, steps * prediction.cycleLength)
  }
  for (let i = 0; i < maxCount && cursor <= to; i += 1) {
    out.push(cursor)
    cursor = addDays(cursor, prediction.cycleLength)
  }
  return out
}

const EMPTY_CONTEXT = (): DateContext => ({
  cycleStart: null,
  cycleDay: null,
  phase: 'unknown',
  periodDay: null,
  isPeriod: false,
  predictedPeriod: false,
  isOvulation: false,
  isFertile: false,
})

/**
 * 一次算出某段日期区间的日历标记（实际经期 / 预测经期 / 排卵 / 易孕 / 周期阶段）。
 * 日历与单日详情共用，避免逐日重复计算。
 */
export function buildDayContexts(
  cycles: readonly Cycle[],
  prediction: Prediction,
  from: ISODate,
  to: ISODate,
  today: ISODate = todayISO(),
): Map<ISODate, DateContext> {
  const map = new Map<ISODate, DateContext>()
  const days = eachDay(from, to)
  for (const day of days) map.set(day, EMPTY_CONTEXT())

  // 1. 实际经期
  for (const cycle of cycles) {
    if (cycle.startDate > to) continue
    const end = effectiveEnd(cycle, today)
    if (end < from) continue
    const start = cycle.startDate < from ? from : cycle.startDate
    for (const day of eachDay(start, minISO(end, to))) {
      const ctx = map.get(day)
      if (!ctx) continue
      ctx.isPeriod = true
      ctx.cycleStart = cycle.startDate
      ctx.periodDay = diffDays(cycle.startDate, day) + 1
      ctx.cycleDay = ctx.periodDay
      ctx.phase = 'menstrual'
    }
  }

  if (!prediction.cycleLength) return map

  const actualStarts = new Set(sortCycles(cycles).map((c) => c.startDate))
  const starts = [
    ...Array.from(actualStarts).filter((s) => s <= to),
    ...projectedCycleStarts(prediction, from, to),
  ]
    .filter((value, index, arr) => arr.indexOf(value) === index)
    .sort()

  const virtual = starts.map((start) => ({
    start,
    periodEnd: addDays(start, prediction.periodLength - 1),
    ovulation: addDays(start, prediction.cycleLength - prediction.lutealLength),
    predicted: !actualStarts.has(start),
  }))

  // 2. 预测经期
  for (const cycle of virtual) {
    if (!cycle.predicted) continue
    if (cycle.start > to || cycle.periodEnd < from) continue
    for (const day of eachDay(cycle.start < from ? from : cycle.start, minISO(cycle.periodEnd, to))) {
      const ctx = map.get(day)
      if (!ctx || ctx.isPeriod) continue
      ctx.predictedPeriod = true
      ctx.cycleStart = cycle.start
      ctx.periodDay = diffDays(cycle.start, day) + 1
      ctx.cycleDay = ctx.periodDay
      ctx.phase = 'menstrual'
    }
  }

  // 3. 排卵日 / 易孕期
  for (const cycle of virtual) {
    for (const day of eachDay(addDays(cycle.ovulation, -5), addDays(cycle.ovulation, 1))) {
      if (day < from || day > to) continue
      const ctx = map.get(day)
      if (!ctx || ctx.isPeriod || ctx.predictedPeriod) continue
      ctx.isFertile = true
      const isOvulationDay = day === cycle.ovulation
      if (isOvulationDay) {
        ctx.isOvulation = true
        ctx.phase = 'ovulation'
      } else if (ctx.phase !== 'ovulation') {
        ctx.phase = 'fertile'
      }
    }
  }

  // 4. 周期阶段
  for (const day of days) {
    const ctx = map.get(day)
    if (!ctx) continue
    if (ctx.cycleStart === null) {
      const previous = starts.filter((s) => s <= day)
      const start = previous[previous.length - 1]
      if (!start) continue
      ctx.cycleStart = start
      ctx.cycleDay = diffDays(start, day) + 1
    }
    if (ctx.phase === 'unknown' && ctx.cycleDay !== null) {
      const ovulationDay = prediction.cycleLength - prediction.lutealLength
      ctx.phase =
        ctx.cycleDay > prediction.cycleLength - prediction.lutealLength
          ? 'luteal'
          : ctx.cycleDay > ovulationDay
            ? 'luteal'
            : ctx.cycleDay >= ovulationDay - 5
              ? 'fertile'
              : 'follicular'
    }
  }

  return map
}

export function getDateContext(
  date: ISODate,
  cycles: readonly Cycle[],
  prediction: Prediction,
  today: ISODate = todayISO(),
): DateContext {
  return buildDayContexts(cycles, prediction, date, date, today).get(date) ?? EMPTY_CONTEXT()
}

export function phaseLabel(phase: Phase): string {
  switch (phase) {
    case 'menstrual':
      return '月经期'
    case 'follicular':
      return '卵泡期'
    case 'fertile':
      return '易孕期'
    case 'ovulation':
      return '排卵期'
    case 'luteal':
      return '黄体期'
    default:
      return '待记录'
  }
}

export interface RingSegment {
  key: 'menstrual' | 'ovulation' | 'luteal'
  startDay: number
  days: number
}

export interface RingLayout {
  circumference: number
  radius: number
  segments: RingSegment[]
  /** 进度标记所在的天（1 起） */
  markerDay: number | null
  cycleLength: number
}

/**
 * 周期环几何：月经期（玫瑰）→ 卵泡期（底色）→ 排卵期（淡紫）→ 黄体期（奶杏）。
 * startDay 以 1 为第一天。
 */
export function buildRingLayout(prediction: Prediction, radius = 100): RingLayout {
  const cycleLength = prediction.cycleLength || 28
  const periodLength = clamp(prediction.periodLength || 5, 1, 10)
  const ovulationDay = clamp(
    cycleLength - prediction.lutealLength,
    periodLength + 1,
    cycleLength - 1,
  )
  const ovulationStart = clamp(ovulationDay - 1, 1, cycleLength)
  const ovulationDays = clamp(2, 1, cycleLength - ovulationStart + 1)
  const lutealStart = ovulationStart + ovulationDays
  const lutealDays = Math.max(0, cycleLength - lutealStart + 1)

  const segments: RingSegment[] = [
    { key: 'menstrual', startDay: 1, days: Math.min(periodLength, cycleLength) },
    { key: 'ovulation', startDay: ovulationStart, days: ovulationDays },
  ]
  if (lutealDays > 0) segments.push({ key: 'luteal', startDay: lutealStart, days: lutealDays })

  const markerDay =
    prediction.basis === 'none'
      ? null
      : prediction.isOnPeriod && prediction.periodDay
        ? clamp(prediction.periodDay, 1, cycleLength)
        : clamp(prediction.cycleDay ?? 1, 1, cycleLength)

  return {
    circumference: 2 * Math.PI * radius,
    radius,
    segments,
    markerDay,
    cycleLength,
  }
}

export { ONGOING_DISPLAY_CAP, LUTEAL_MIN, LUTEAL_MAX, MIN_CYCLE_DAYS, MAX_CYCLE_DAYS }
export { periodDaysSet }
