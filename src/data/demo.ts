import type { Cycle, DayLog, Flow, MoodId, Pain, Settings, SymptomId } from '@/domain/types'
import { defaultSettings } from '@/domain/defaults'
import { addDays, type ISODate } from '@/lib/date'

interface DemoVault {
  settings: Settings
  cycles: Cycle[]
  logs: DayLog[]
}

/**
 * 仅供开发环境预览 / 截图使用的演示数据。
 * 以“今天”为锚点，最近一个周期进行到第 2 天，过去 8 个周期长度在 27–31 天之间。
 */
export function createDemoVault(today: ISODate): DemoVault {
  const settings: Settings = {
    ...defaultSettings(),
    onboarded: true,
    consentedAt: `${addDays(today, -120)}T10:00:00.000Z`,
    goal: 'track',
    avgCycle: 28,
    periodLength: 5,
    theme: 'sakura',
    lastBackupAt: `${addDays(today, -3)}T09:00:00.000Z`,
  }

  const gaps = [29, 28, 31, 27, 28, 30, 28, 29]
  const lastStart = addDays(today, -1)
  const starts: ISODate[] = [lastStart]
  for (const gap of gaps) starts.unshift(addDays(starts[0], -gap))

  const now = Date.now()
  const cycles: Cycle[] = starts.map((start, index) => {
    const isLast = index === starts.length - 1
    const bleedDays = 4 + (index % 3)
    return {
      id: `demo-cycle-${index + 1}`,
      startDate: start,
      endDate: isLast ? null : addDays(start, bleedDays - 1),
      createdAt: now,
      updatedAt: now,
    }
  })

  const logs = new Map<string, DayLog>()
  const flows: Flow[] = [3, 3, 2, 2, 1, 1]
  const pains: Pain[] = [3, 2, 2, 1, 0, 0]
  const periodSymptoms: SymptomId[][] = [
    ['cramps', 'backache', 'fatigue'],
    ['cramps', 'bloating'],
    ['fatigue', 'backache'],
    ['fatigue'],
    [],
    [],
  ]
  const periodMoods: MoodId[][] = [['sensitive'], ['calm'], ['calm'], ['happy'], [], []]

  cycles.forEach((cycle, index) => {
    const bleedDays = 4 + (index % 3)
    for (let d = 0; d < bleedDays; d += 1) {
      const date = addDays(cycle.startDate, d)
      if (date > today) continue
      const log: DayLog = {
        id: date,
        date,
        flow: flows[d] ?? 1,
        pain: pains[d] ?? 0,
        symptoms: [...(periodSymptoms[d] ?? [])],
        moods: [...(periodMoods[d] ?? [])],
        createdAt: now,
        updatedAt: now,
      }
      if (d === 0 && index === cycles.length - 2) {
        log.note = '第一天有点累，喝了姜茶，早点睡了。'
        log.meds = ['止痛药']
      }
      if (d === 1) {
        log.temperature = 36.5
      }
      logs.set(date, log)
    }

    const mid = addDays(cycle.startDate, 9)
    if (mid <= today) {
      logs.set(mid, {
        id: mid,
        date: mid,
        symptoms: index % 2 === 0 ? ['headache'] : ['acne'],
        moods: index % 2 === 0 ? ['happy'] : ['calm'],
        weight: 52.4,
        createdAt: now,
        updatedAt: now,
      })
    }

    const premenstrual = addDays(cycle.startDate, 22)
    if (premenstrual <= today) {
      logs.set(premenstrual, {
        id: premenstrual,
        date: premenstrual,
        symptoms: index % 2 === 0 ? ['bloating', 'breast'] : ['constipation'],
        moods: index % 2 === 0 ? ['sensitive', 'low'] : ['anxious'],
        createdAt: now,
        updatedAt: now,
      })
    }

    const ovulation = addDays(cycle.startDate, 14)
    if (ovulation <= today) {
      logs.set(ovulation, {
        id: ovulation,
        date: ovulation,
        symptoms: [],
        discharge: 'stretchy',
        moods: ['happy'],
        temperature: 36.7,
        createdAt: now,
        updatedAt: now,
      })
    }
  })

  // 今天：经期第 2 天
  logs.set(today, {
    id: today,
    date: today,
    flow: 3,
    pain: 2,
    symptoms: ['cramps', 'backache'],
    moods: ['calm'],
    note: '今天量有点多，下午热敷了一会儿，好多了。',
    createdAt: now,
    updatedAt: now,
  })

  return {
    settings,
    cycles,
    logs: Array.from(logs.values()).sort((a, b) => (a.date < b.date ? -1 : 1)),
  }
}
