import { describe, expect, it } from 'vitest'
import type { Cycle, DayLog, Settings } from '@/domain/types'
import { defaultSettings } from '@/domain/defaults'
import { predictCycle } from '@/domain/prediction'
import { buildBackup, buildLogsCsv, parseBackup, serializeBackup } from '@/data/backup'
import { buildIcs } from '@/data/ics'
import { sanitizeCycle, sanitizeLog, sanitizeSettings } from '@/domain/validation'

const today = '2026-12-11'
const settings: Settings = { ...defaultSettings(), onboarded: true }

const cycles: Cycle[] = [
  { id: 'c1', startDate: '2026-11-01', endDate: '2026-11-05', createdAt: 1, updatedAt: 1 },
  { id: 'c2', startDate: '2026-11-29', endDate: '2026-12-03', createdAt: 1, updatedAt: 1 },
  { id: 'c3', startDate: '2026-12-27', endDate: null, createdAt: 1, updatedAt: 1 },
]

const logs: DayLog[] = [
  {
    id: '2026-11-29',
    date: '2026-11-29',
    flow: 3,
    pain: 2,
    symptoms: ['cramps', 'backache'],
    moods: ['calm'],
    discharge: 'little',
    temperature: 36.5,
    weight: 52.3,
    intimacy: { had: true, protected: true },
    meds: ['止痛药'],
    note: '第一天，热敷后好一些。',
    createdAt: 1,
    updatedAt: 1,
  },
]

describe('备份与导入', () => {
  it('导出再导入保持一致', () => {
    const file = buildBackup({ settings, cycles, logs })
    const parsed = parseBackup(serializeBackup(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.data.cycles).toHaveLength(3)
    expect(parsed.data.logs).toHaveLength(1)
    expect(parsed.data.logs[0].symptoms).toEqual(['cramps', 'backache'])
    expect(parsed.data.settings.avgCycle).toBe(28)
  })

  it('拒绝无效文件和陌生文件', () => {
    expect(parseBackup('not json').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'other' })).ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'lunae', schema: 2, cycles: [] })).ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'lunae', schema: 1 })).ok).toBe(false)
  })

  it('过滤未知枚举与越界数值', () => {
    const sanitized = sanitizeSettings({
      avgCycle: 999,
      periodLength: 0,
      lutealLength: 30,
      theme: 'neon',
      reminders: { dailyLogTime: '99:99' },
      goal: 'unknown',
    })
    expect(sanitized.avgCycle).toBe(45)
    expect(sanitized.periodLength).toBe(1)
    expect(sanitized.lutealLength).toBe(18)
    expect(sanitized.theme).toBe('sakura')
    expect(sanitized.reminders.dailyLogTime).toBe('21:00')
    expect(sanitized.goal).toBe('track')
  })

  it('拒绝非法日期与非法记录', () => {
    expect(sanitizeCycle({ startDate: '2026-02-30' })).toBeNull()
    expect(sanitizeLog({ date: 'abc' })).toBeNull()
    const log = sanitizeLog({
      date: '2026-12-11',
      flow: 9,
      pain: 2.4,
      symptoms: ['cramps', 'unknown'],
      moods: ['calm', 'weird'],
      temperature: 50,
      weight: 10,
      note: 'x'.repeat(300),
    })
    expect(log?.flow).toBeUndefined()
    expect(log?.pain).toBe(2)
    expect(log?.symptoms).toEqual(['cramps'])
    expect(log?.moods).toEqual(['calm'])
    expect(log?.temperature).toBeUndefined()
    expect(log?.weight).toBeUndefined()
    expect(log?.note).toHaveLength(200)
  })
})

describe('CSV 导出', () => {
  it('包含 BOM、表头与中文标签', () => {
    const csv = buildLogsCsv(logs)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('日期')
    expect(csv).toContain('腹痛、腰酸')
    expect(csv).toContain('平静')
    expect(csv).toContain('止痛药')
    expect(csv.split('\r\n')).toHaveLength(2)
  })

  it('防止 CSV 公式注入', () => {
    const csv = buildLogsCsv([{ ...logs[0], note: '=HYPERLINK("http://evil")' }])
    expect(csv).toContain("'=HYPERLINK")
    expect(csv).not.toMatch(/,=HYPERLINK/)
  })
})

describe('日历文件导出', () => {
  it('生成隐私标题的经期事件', () => {
    const prediction = predictCycle(cycles, settings, today)
    const ics = buildIcs(prediction, settings, { privacy: true, today })
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).toContain('SUMMARY:小月提醒')
    expect(ics).not.toContain('SUMMARY:经期预计开始')
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(12)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261227')
  })

  it('非隐私标题与服药提醒', () => {
    const pillSettings: Settings = {
      ...settings,
      reminders: { ...settings.reminders, privacyMode: false, pill: true, pillTime: '21:00' },
    }
    const ics = buildIcs(predictCycle(cycles, pillSettings, today), pillSettings, { today })
    expect(ics).toContain('SUMMARY:经期预计开始')
    expect(ics).toContain('SUMMARY:服药提醒')
    expect(ics).toContain('RRULE:FREQ=DAILY;INTERVAL=1;COUNT=90')
  })

  it('每行不超过 75 字节', () => {
    const prediction = predictCycle(cycles, settings, today)
    const ics = buildIcs(prediction, settings, { today })
    const encoder = new TextEncoder()
    for (const line of ics.split('\r\n')) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    }
  })
})
