import { describe, expect, it } from 'vitest'
import type { Cycle, Settings } from '@/domain/types'
import { defaultSettings } from '@/domain/defaults'
import {
  analyzeCycles,
  buildDayContexts,
  buildRingLayout,
  predictCycle,
  projectedCycleStarts,
} from '@/domain/prediction'
import { addDays } from '@/lib/date'

const settings: Settings = { ...defaultSettings(), avgCycle: 28, periodLength: 5, lutealLength: 14 }

function makeCycles(starts: string[], ends: (string | null)[] = []): Cycle[] {
  return starts.map((startDate, index) => ({
    id: `c-${index}`,
    startDate,
    endDate: ends[index] ?? null,
    createdAt: 0,
    updatedAt: 0,
  }))
}

describe('周期分析与预测', () => {
  it('没有记录时返回空预测', () => {
    const prediction = predictCycle([], settings, '2026-12-11')
    expect(prediction.basis).toBe('none')
    expect(prediction.nextStart).toBeNull()
    expect(prediction.phase).toBe('unknown')
    expect(prediction.cycleLength).toBe(28)
    expect(prediction.isOnPeriod).toBe(false)
  })

  it('不足 3 个周期时使用设置的平均周期', () => {
    const cycles = makeCycles(['2026-11-13'], ['2026-11-17'])
    const prediction = predictCycle(cycles, settings, '2026-12-11')
    expect(prediction.basis).toBe('default')
    expect(prediction.sampleSize).toBe(0)
    expect(prediction.nextStart).toBe('2026-12-11')
    expect(prediction.daysUntilNext).toBe(0)
    expect(prediction.cycleLength).toBe(28)
  })

  it('3 个以上周期使用近期加权平均', () => {
    const cycles = makeCycles(
      ['2026-01-01', '2026-01-29', '2026-02-27', '2026-03-29'],
      ['2026-01-05', '2026-02-02', '2026-03-03', '2026-04-02'],
    )
    const analysis = analyzeCycles(cycles, settings, '2026-04-05')
    // 28 * 1 + 29 * 2 + 30 * 3 = 176 / 6 ≈ 29.3
    expect(analysis.lengths).toEqual([28, 29, 30])
    expect(analysis.sampleSize).toBe(3)
    expect(analysis.basis).toBe('history')
    expect(analysis.cycleLength).toBe(29)
    expect(analysis.periodLength).toBe(5)

    const prediction = predictCycle(cycles, settings, '2026-04-05')
    expect(prediction.nextStart).toBe('2026-04-27')
    expect(prediction.daysUntilNext).toBe(22)
    expect(prediction.cycleDay).toBe(8)
    expect(prediction.ovulationInCycle).toBe('2026-04-13')
    expect(prediction.phase).toBe('follicular')
  })

  it('波动较大时给出预测区间', () => {
    const cycles = makeCycles(
      ['2026-01-01', '2026-01-19', '2026-02-28', '2026-03-20'],
      ['2026-01-05', '2026-01-23', '2026-03-04', '2026-03-24'],
    )
    const analysis = analyzeCycles(cycles, settings, '2026-03-25')
    expect(analysis.lengths).toEqual([18, 40, 20])
    expect(analysis.irregular).toBe(true)
    expect(analysis.cycleLength).toBe(26)

    const prediction = predictCycle(cycles, settings, '2026-03-25')
    expect(prediction.irregular).toBe(true)
    expect(prediction.nextStart).toBe('2026-04-15')
    expect(prediction.nextStartMin).toBe('2026-04-05')
    expect(prediction.nextStartMax).toBe('2026-04-25')
  })

  it('经期中的阶段与天数', () => {
    const cycles = makeCycles(['2026-12-10'])
    const prediction = predictCycle(cycles, settings, '2026-12-11')
    expect(prediction.isOnPeriod).toBe(true)
    expect(prediction.periodDay).toBe(2)
    expect(prediction.phase).toBe('menstrual')
    expect(prediction.cycleDay).toBe(2)
    expect(prediction.nextStart).toBe('2027-01-07')
    expect(prediction.ovulationInCycle).toBe('2026-12-24')
  })

  it('推迟超过 7 天可以被识别', () => {
    const cycles = makeCycles(['2026-11-01'], ['2026-11-05'])
    const prediction = predictCycle(cycles, settings, '2026-12-06')
    expect(prediction.daysLate).toBe(7)
    expect(prediction.daysUntilNext).toBe(-7)
    expect(prediction.phase).toBe('luteal')
    expect(prediction.isOnPeriod).toBe(false)
  })

  it('易孕期与排卵日', () => {
    const cycles = makeCycles(['2026-12-01'], ['2026-12-05'])
    const prediction = predictCycle(cycles, settings, '2026-12-15')
    expect(prediction.ovulationInCycle).toBe('2026-12-15')
    expect(prediction.phase).toBe('ovulation')
    expect(prediction.ovulation).toBe('2026-12-15')
    expect(prediction.fertileStart).toBe('2026-12-10')
    expect(prediction.fertileEnd).toBe('2026-12-16')
  })

  it('周期环分段与当前位置', () => {
    const cycles = makeCycles(['2026-12-10'])
    const prediction = predictCycle(cycles, settings, '2026-12-11')
    const ring = buildRingLayout(prediction, 100)
    expect(ring.cycleLength).toBe(28)
    expect(ring.markerDay).toBe(2)
    const menstrual = ring.segments.find((segment) => segment.key === 'menstrual')
    const ovulation = ring.segments.find((segment) => segment.key === 'ovulation')
    expect(menstrual?.days).toBe(5)
    expect(ovulation?.days).toBe(2)
    expect(ring.segments.length).toBe(3)
    expect(Math.round(ring.circumference)).toBe(628)
  })
})

describe('日历标记', () => {
  const cycles = makeCycles(['2026-12-01'], ['2026-12-05'])
  const prediction = predictCycle(cycles, settings, '2026-12-11')

  it('实际经期优先于预测', () => {
    const map = buildDayContexts(
      cycles,
      prediction,
      '2026-11-25',
      '2027-01-05',
      '2026-12-11',
    )
    const first = map.get('2026-12-01')
    expect(first?.isPeriod).toBe(true)
    expect(first?.periodDay).toBe(1)
    expect(first?.phase).toBe('menstrual')

    const predicted = map.get('2026-12-30')
    expect(predicted?.predictedPeriod).toBe(true)
    expect(predicted?.isPeriod).toBe(false)
    expect(predicted?.periodDay).toBe(2)

    const ovulation = map.get('2026-12-15')
    expect(ovulation?.isOvulation).toBe(true)
    expect(ovulation?.isFertile).toBe(true)
    expect(ovulation?.phase).toBe('ovulation')

    const fertile = map.get('2026-12-12')
    expect(fertile?.isFertile).toBe(true)
    expect(fertile?.isOvulation).toBe(false)

    const before = map.get('2026-11-30')
    expect(before?.cycleStart).toBeNull()
    expect(before?.phase).toBe('unknown')
  })

  it('预测周期向后延伸', () => {
    const starts = projectedCycleStarts(prediction, '2026-12-01', '2027-06-01')
    expect(starts[0]).toBe('2026-12-29')
    expect(starts[1]).toBe(addDays('2026-12-29', 28))
    expect(starts.every((date) => date >= '2026-12-01')).toBe(true)
  })
})
