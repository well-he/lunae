import type { Cycle } from './types'
import { addDays, diffDays, isValidISO, maxISO, minISO, todayISO, type ISODate } from '@/lib/date'
import { newId } from '@/lib/utils'
/** 未确认结束的经期，最多按 9 天显示，避免“经期第 40 天” */
export const ONGOING_DISPLAY_CAP = 9

export interface CycleOptions {
  today: ISODate
  periodLength: number
}

export function sortCycles(cycles: readonly Cycle[]): Cycle[] {
  return [...cycles].sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0))
}

export function isOngoing(cycle: Cycle): boolean {
  return cycle.endDate === null
}

/** 一天是否属于某个周期（把未结束周期视为只到今天） */
export function effectiveEnd(cycle: Cycle, today: ISODate = todayISO()): ISODate {
  if (cycle.endDate) return cycle.endDate >= cycle.startDate ? cycle.endDate : cycle.startDate
  const capped = addDays(cycle.startDate, ONGOING_DISPLAY_CAP - 1)
  return minISO(capped, today >= cycle.startDate ? today : cycle.startDate)
}

export function isDateInCycle(cycle: Cycle, date: ISODate, today: ISODate = todayISO()): boolean {
  return date >= cycle.startDate && date <= effectiveEnd(cycle, today)
}

export function periodLengthOf(cycle: Cycle, today: ISODate = todayISO()): number {
  if (cycle.endDate) return Math.max(1, diffDays(cycle.startDate, cycle.endDate) + 1)
  return Math.max(1, diffDays(cycle.startDate, effectiveEnd(cycle, today)) + 1)
}

/**
 * 规范化周期：排序、修正 end < start、合并重叠/重复开始的周期。
 * 一个未结束的周期遇到更晚的开始日时，会在新周期前一天结束。
 */
export function normalizeCycles(cycles: readonly Cycle[], _today: ISODate = todayISO()): Cycle[] {
  const valid = cycles
    .filter((c) => c && isValidISO(c.startDate) && (c.endDate === null || isValidISO(c.endDate)))
    .map((c) => ({
      ...c,
      startDate: c.startDate,
      endDate: c.endDate && c.endDate >= c.startDate ? c.endDate : c.endDate && c.endDate < c.startDate ? c.startDate : null,
    }))
  valid.sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0))

  const out: Cycle[] = []
  for (const cycle of valid) {
    const last = out[out.length - 1]
    if (!last) {
      out.push({ ...cycle })
      continue
    }
    if (cycle.startDate <= last.startDate) {
      // 同一天开始：合并（未结束优先）
      last.endDate = last.endDate === null || cycle.endDate === null ? null : maxISO(last.endDate, cycle.endDate)
      last.updatedAt = Math.max(last.updatedAt, cycle.updatedAt)
      continue
    }
    if (last.endDate === null) {
      last.endDate = addDays(cycle.startDate, -1) >= last.startDate ? addDays(cycle.startDate, -1) : last.startDate
    }
    if (cycle.startDate <= last.endDate) {
      last.endDate = cycle.endDate === null ? null : maxISO(last.endDate, cycle.endDate)
      last.updatedAt = Math.max(last.updatedAt, cycle.updatedAt)
    } else {
      out.push({ ...cycle })
    }
  }
  return out
}

function makeCycle(startDate: ISODate, endDate: ISODate | null): Cycle {
  const now = Date.now()
  return { id: newId(), startDate, endDate, createdAt: now, updatedAt: now }
}

/** 记录“经期开始”。start 在过去时，按平均经期长度回填结束日。 */
export function startPeriodOn(cycles: readonly Cycle[], date: ISODate, opts: CycleOptions): Cycle[] {
  const normalized = normalizeCycles(cycles, opts.today)
  for (const c of normalized) {
    if (c.startDate <= date && date <= effectiveEnd(c, opts.today)) return normalized
  }
  let endDate: ISODate | null = null
  if (date < opts.today) {
    const guess = addDays(date, Math.max(1, Math.round(opts.periodLength)) - 1)
    // 按平均经期推算的结束日还没到，就视为仍在经期中
    endDate = guess >= opts.today ? null : guess
  }
  return normalizeCycles([...normalized, makeCycle(date, endDate)], opts.today)
}

/** 记录“经期结束”（date 视为最后一天）。返回 unchanged 表示没有可结束的周期。 */
export function endPeriodOn(
  cycles: readonly Cycle[],
  date: ISODate,
  today: ISODate = todayISO(),
): { cycles: Cycle[]; changed: boolean } {
  const normalized = normalizeCycles(cycles, today)
  const candidates = normalized.filter(
    (c) => c.startDate <= date && (c.endDate === null || c.endDate >= date),
  )
  if (!candidates.length) return { cycles: normalized, changed: false }
  const target = candidates[candidates.length - 1]
  if (target.endDate === date) return { cycles: normalized, changed: false }
  target.endDate = date
  target.updatedAt = Date.now()
  return { cycles: normalizeCycles(normalized, today), changed: true }
}

/** 删除某一天的经期记录；必要时拆分周期 */
export function removePeriodDay(
  cycles: readonly Cycle[],
  date: ISODate,
  today: ISODate = todayISO(),
): { cycles: Cycle[]; changed: boolean } {
  const normalized = normalizeCycles(cycles, today)
  const index = normalized.findIndex((c) => isDateInCycle(c, date, today))
  if (index === -1) return { cycles: normalized, changed: false }
  const target = normalized[index]
  const end = effectiveEnd(target, today)
  const now = Date.now()

  let replacements: Cycle[] = []
  if (date === target.startDate && date === end) {
    replacements = []
  } else if (date === target.startDate) {
    replacements = [{ ...target, startDate: addDays(date, 1), updatedAt: now }]
  } else if (date === end) {
    replacements = [{ ...target, endDate: addDays(date, -1), updatedAt: now }]
  } else {
    const left: Cycle = { ...target, endDate: addDays(date, -1), updatedAt: now }
    const right: Cycle = {
      ...target,
      id: newId(),
      startDate: addDays(date, 1),
      endDate: target.endDate,
      createdAt: now,
      updatedAt: now,
    }
    replacements = [left, right]
  }
  const next = [...normalized.slice(0, index), ...replacements, ...normalized.slice(index + 1)]
  return { cycles: normalizeCycles(next, today), changed: true }
}

/**
 * 批量补记经期：把选中的日期按连续段合并为周期，
 * 与已有周期重叠（或相隔 ≤ 2 天）时自动延长/合并，避免重复记录。
 */
export function backfillPeriodOn(
  cycles: readonly Cycle[],
  dates: readonly ISODate[],
  opts: CycleOptions,
): { cycles: Cycle[]; changed: boolean } {
  const sortedDates = [...new Set(dates.filter((d) => isValidISO(d)))].sort()
  if (!sortedDates.length) return { cycles: normalizeCycles(cycles, opts.today), changed: false }

  const runs: { start: ISODate; end: ISODate }[] = []
  for (const date of sortedDates) {
    const last = runs[runs.length - 1]
    if (last && diffDays(last.end, date) <= 1) {
      last.end = date
    } else {
      runs.push({ start: date, end: date })
    }
  }

  let next = normalizeCycles(cycles, opts.today)
  for (const run of runs) {
    const windowStart = addDays(run.start, -2)
    const windowEnd = addDays(run.end, 2)
    const mergedIndexes: number[] = []
    let start = run.start
    let end = run.end
    next.forEach((c, i) => {
      if (c.startDate <= windowEnd && effectiveEnd(c, opts.today) >= windowStart) {
        mergedIndexes.push(i)
        start = minISO(start, c.startDate)
        end = maxISO(end, effectiveEnd(c, opts.today))
      }
    })

    const endDate: ISODate | null = end >= opts.today ? null : end
    if (!mergedIndexes.length) {
      next.push(makeCycle(start, endDate))
      next = normalizeCycles(next, opts.today)
      continue
    }

    const first = next[mergedIndexes[0]]
    const merged: Cycle = {
      ...first,
      startDate: start,
      endDate,
      updatedAt: Date.now(),
    }
    next = normalizeCycles(
      [...next.filter((_, i) => !mergedIndexes.includes(i)), merged],
      opts.today,
    )
  }
  return { cycles: next, changed: true }
}

/** 所有实际经期日（未结束周期最多到今天 / 9 天） */
export function periodDaysSet(cycles: readonly Cycle[], today: ISODate = todayISO()): Set<ISODate> {
  const set = new Set<ISODate>()
  for (const cycle of cycles) {
    const end = effectiveEnd(cycle, today)
    let cursor = cycle.startDate
    for (let i = 0; i < 60 && cursor <= end; i += 1) {
      set.add(cursor)
      cursor = addDays(cursor, 1)
    }
  }
  return set
}
