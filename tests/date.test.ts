import { describe, expect, it } from 'vitest'
import {
  addDays,
  diffDays,
  eachDay,
  formatCN,
  formatShortWeekday,
  humanCountdown,
  isValidISO,
  monthMatrix,
  relativeDayLabel,
  shiftMonth,
  startOfMonthISO,
  todayISO,
} from '@/lib/date'

describe('日期基础工具', () => {
  it('校验 ISO 日期', () => {
    expect(isValidISO('2026-12-11')).toBe(true)
    expect(isValidISO('2024-02-29')).toBe(true)
    expect(isValidISO('2026-02-29')).toBe(false)
    expect(isValidISO('2026-13-01')).toBe(false)
    expect(isValidISO('2026-12-32')).toBe(false)
    expect(isValidISO('2026-1-1')).toBe(false)
    expect(isValidISO('')).toBe(false)
    expect(isValidISO(null)).toBe(false)
  })

  it('加减天数跨月、跨年、闰年', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('计算天数差（有符号）', () => {
    expect(diffDays('2026-12-01', '2026-12-11')).toBe(10)
    expect(diffDays('2026-12-11', '2026-12-01')).toBe(-10)
    expect(diffDays('2026-12-11', '2026-12-11')).toBe(0)
    expect(diffDays('2026-12-31', '2027-01-01')).toBe(1)
  })

  it('生成连续日期区间', () => {
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
    expect(eachDay('2026-12-02', '2026-12-01')).toEqual([])
  })

  it('月视图从周日开始，共 42 格', () => {
    const cells = monthMatrix(2026, 12)
    expect(cells).toHaveLength(42)
    expect(cells[0].date).toBe('2026-11-29')
    expect(cells[0].inMonth).toBe(false)
    expect(cells[2].date).toBe('2026-12-01')
    expect(cells[2].inMonth).toBe(true)
    expect(cells[41].date).toBe('2027-01-09')
    expect(startOfMonthISO(2026, 12)).toBe('2026-12-01')
  })

  it('切换月份跨年', () => {
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth(2026, 12, 0)).toEqual({ year: 2026, month: 12 })
  })

  it('中文格式化与相对日期', () => {
    expect(formatCN('2026-12-05')).toBe('12月5日')
    expect(formatShortWeekday('2026-12-11')).toBe('周五')
    expect(relativeDayLabel('2026-12-11', '2026-12-11')).toBe('今天')
    expect(relativeDayLabel('2026-12-12', '2026-12-11')).toBe('明天')
    expect(relativeDayLabel('2026-12-10', '2026-12-11')).toBe('昨天')
    expect(relativeDayLabel('2026-12-20', '2026-12-11')).toBe('12月20日')
    expect(humanCountdown('2026-12-23', '2026-12-11')).toBe('还有 12 天')
    expect(humanCountdown('2026-12-11', '2026-12-11')).toBe('就是今天')
    expect(humanCountdown('2026-12-09', '2026-12-11')).toBe('已过 2 天')
  })

  it('todayISO 返回本地日期', () => {
    const date = new Date(2026, 11, 11, 23, 30)
    expect(todayISO(date)).toBe('2026-12-11')
  })
})
