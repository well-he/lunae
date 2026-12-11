import { describe, expect, it } from 'vitest'
import type { Cycle } from '@/domain/types'
import {
  backfillPeriodOn,
  effectiveEnd,
  endPeriodOn,
  normalizeCycles,
  periodDaysSet,
  removePeriodDay,
  startPeriodOn,
} from '@/domain/periods'

const today = '2026-12-11'
const opts = { today, periodLength: 5 }

function cycle(startDate: string, endDate: string | null, id = `${startDate}-${endDate}`): Cycle {
  return { id, startDate, endDate, createdAt: 0, updatedAt: 0 }
}

const signature = (cycles: Cycle[]) => cycles.map((item) => `${item.startDate}~${item.endDate}`)

describe('经期记录操作', () => {
  it('开始经期：今天记录为进行中', () => {
    const result = startPeriodOn([], today, opts)
    expect(result).toHaveLength(1)
    expect(result[0].startDate).toBe(today)
    expect(result[0].endDate).toBeNull()
  })

  it('开始经期：过去日期按平均经期天数回填', () => {
    const result = startPeriodOn([], '2026-12-05', opts)
    expect(result[0].startDate).toBe('2026-12-05')
    expect(result[0].endDate).toBe('2026-12-09')
  })

  it('开始经期：昨天开始且按平均天数仍未结束时，视为进行中', () => {
    const result = startPeriodOn([], '2026-12-10', opts)
    expect(result[0].startDate).toBe('2026-12-10')
    expect(result[0].endDate).toBeNull()
  })

  it('开始经期：已在经期内不重复创建', () => {
    const existing = [cycle('2026-12-10', null)]
    const result = startPeriodOn(existing, today, opts)
    expect(signature(result)).toEqual(signature(existing))
  })

  it('结束经期：把当天记为最后一天', () => {
    const result = endPeriodOn([cycle('2026-12-08', null)], today, today)
    expect(result.changed).toBe(true)
    expect(result.cycles[0].endDate).toBe(today)
  })

  it('结束经期：没有进行中的记录时返回 false', () => {
    const result = endPeriodOn([cycle('2026-12-01', '2026-12-05')], today, today)
    expect(result.changed).toBe(false)
  })

  it('批量补记：连续日期合并为一次经期', () => {
    const result = backfillPeriodOn([], ['2026-12-01', '2026-12-02', '2026-12-03'], opts)
    expect(result.changed).toBe(true)
    expect(result.cycles).toHaveLength(1)
    expect(result.cycles[0].startDate).toBe('2026-12-01')
    expect(result.cycles[0].endDate).toBe('2026-12-03')
  })

  it('批量补记：包含今天时保持进行中', () => {
    const result = backfillPeriodOn([], ['2026-12-10', '2026-12-11'], opts)
    expect(result.cycles[0].endDate).toBeNull()
  })

  it('批量补记：与已有周期相邻时合并', () => {
    const existing = [cycle('2026-12-01', '2026-12-03')]
    const result = backfillPeriodOn(existing, ['2026-12-04', '2026-12-05'], opts)
    expect(result.cycles).toHaveLength(1)
    expect(result.cycles[0].startDate).toBe('2026-12-01')
    expect(result.cycles[0].endDate).toBe('2026-12-05')
  })

  it('批量补记：相隔较远时新增一次经期', () => {
    const existing = [cycle('2026-12-01', '2026-12-03')]
    const result = backfillPeriodOn(existing, ['2026-11-01', '2026-11-02'], opts)
    expect(result.cycles).toHaveLength(2)
    expect(result.cycles[0].startDate).toBe('2026-11-01')
  })

  it('删除中间一天会拆分周期', () => {
    const result = removePeriodDay([cycle('2026-12-01', '2026-12-05')], '2026-12-03', today)
    expect(result.changed).toBe(true)
    expect(signature(result.cycles)).toEqual(['2026-12-01~2026-12-02', '2026-12-04~2026-12-05'])
  })

  it('删除首日 / 末日会缩短周期', () => {
    const first = removePeriodDay([cycle('2026-12-01', '2026-12-05')], '2026-12-01', today)
    expect(signature(first.cycles)).toEqual(['2026-12-02~2026-12-05'])
    const last = removePeriodDay([cycle('2026-12-01', '2026-12-05')], '2026-12-05', today)
    expect(signature(last.cycles)).toEqual(['2026-12-01~2026-12-04'])
  })

  it('删除唯一一天会删除整个周期', () => {
    const result = removePeriodDay([cycle('2026-12-03', '2026-12-03')], '2026-12-03', today)
    expect(result.cycles).toHaveLength(0)
    expect(result.changed).toBe(true)
  })

  it('未结束周期最多显示 9 天', () => {
    const ongoing = [cycle('2026-12-01', null)]
    expect(effectiveEnd(ongoing[0], '2026-12-20')).toBe('2026-12-09')
    const days = periodDaysSet(ongoing, '2026-12-20')
    expect(days.has('2026-12-09')).toBe(true)
    expect(days.has('2026-12-10')).toBe(false)
  })
})

describe('周期规范化', () => {
  it('排序并合并重叠周期', () => {
    const result = normalizeCycles(
      [cycle('2026-12-04', '2026-12-08'), cycle('2026-12-01', '2026-12-05')],
      today,
    )
    expect(signature(result)).toEqual(['2026-12-01~2026-12-08'])
  })

  it('同日开始去重', () => {
    const result = normalizeCycles(
      [cycle('2026-12-01', '2026-12-03'), cycle('2026-12-01', '2026-12-05')],
      today,
    )
    expect(signature(result)).toEqual(['2026-12-01~2026-12-05'])
  })

  it('未结束周期遇到新周期时，在新周期前一天结束', () => {
    const result = normalizeCycles(
      [cycle('2026-12-01', null), cycle('2026-12-10', null)],
      today,
    )
    expect(signature(result)).toEqual(['2026-12-01~2026-12-09', '2026-12-10~null'])
  })

  it('结束日期早于开始日期时修正', () => {
    const result = normalizeCycles([cycle('2026-12-05', '2026-12-01')], today)
    expect(result[0].endDate).toBe('2026-12-05')
  })
})
