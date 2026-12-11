import { describe, expect, it } from 'vitest'
import type { Cycle, Settings } from '@/domain/types'
import { defaultSettings } from '@/domain/defaults'
import { predictCycle } from '@/domain/prediction'
import { buildInAppReminders } from '@/domain/reminders'
import { dailyTip } from '@/domain/tips'

const today = '2026-12-11'

const baseSettings: Settings = {
  ...defaultSettings(),
  onboarded: true,
  reminders: {
    ...defaultSettings().reminders,
    periodSoon: true,
    periodEnd: true,
    ovulation: false,
    dailyLog: false,
    privacyMode: true,
  },
}

function cycle(startDate: string, endDate: string | null): Cycle {
  return { id: startDate, startDate, endDate, createdAt: 0, updatedAt: 0 }
}

function remindersFor(cycles: Cycle[], settings: Settings = baseSettings, extras: Partial<Parameters<typeof buildInAppReminders>[0]> = {}) {
  const prediction = predictCycle(cycles, settings, today)
  return buildInAppReminders({
    settings,
    prediction,
    today,
    now: new Date(2026, 11, 11, 22, 0),
    hasLogToday: false,
    logCount: 0,
    lastBackupAt: null,
    ...extras,
  })
}

describe('站内提醒', () => {
  it('经期前 3 天提醒', () => {
    const list = remindersFor([cycle('2026-11-16', '2026-11-20')])
    const soon = list.find((item) => item.id === 'period-soon')
    expect(soon).toBeTruthy()
    expect(soon?.title).toContain('3 天')
  })

  it('推迟 7 天提醒就医', () => {
    const list = remindersFor([cycle('2026-11-06', '2026-11-10')])
    expect(list.some((item) => item.id === 'late')).toBe(true)
  })

  it('经期第 5 天后提醒确认结束', () => {
    const list = remindersFor([cycle('2026-12-06', null)])
    const end = list.find((item) => item.id === 'period-end')
    expect(end).toBeTruthy()
    expect(end?.title).toContain('第 6 天')
  })

  it('长时间未结束提醒', () => {
    const list = remindersFor([cycle('2026-11-30', null)])
    expect(list.some((item) => item.id === 'long-period')).toBe(true)
  })

  it('每日记录提醒按设定时间', () => {
    const list = remindersFor([cycle('2026-11-16', '2026-11-20')], {
      ...baseSettings,
      reminders: { ...baseSettings.reminders, dailyLog: true, dailyLogTime: '21:00' },
    })
    expect(list.some((item) => item.id === 'daily-log')).toBe(true)
  })

  it('建议备份，但记录较少时不打扰', () => {
    expect(remindersFor([], baseSettings, { logCount: 5 }).some((item) => item.id === 'backup')).toBe(true)
    expect(remindersFor([], baseSettings, { logCount: 2 }).some((item) => item.id === 'backup')).toBe(false)
  })
})

describe('每日小贴士', () => {
  it('同一天结果稳定，并匹配阶段', () => {
    const first = dailyTip('menstrual', today, 'track')
    const second = dailyTip('menstrual', today, 'track')
    expect(first).toEqual(second)
    expect(first.title.length).toBeGreaterThan(0)
  })

  it('备孕时易孕期提示不同', () => {
    const track = dailyTip('fertile', today, 'track')
    const conceive = dailyTip('fertile', today, 'conceive')
    expect(track).not.toEqual(conceive)
  })
})
