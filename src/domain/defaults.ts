import type { DayLog, ReminderSettings, Settings } from './types'
import type { ISODate } from '@/lib/date'

export const DEFAULT_REMINDERS: ReminderSettings = {
  periodSoon: true,
  ovulation: false,
  periodEnd: true,
  dailyLog: false,
  dailyLogTime: '21:00',
  pill: false,
  pillTime: '21:00',
  privacyMode: true,
}

export function defaultSettings(now: number = Date.now()): Settings {
  return {
    version: 1,
    onboarded: false,
    consentedAt: null,
    goal: 'track',
    avgCycle: 28,
    periodLength: 5,
    lutealLength: 14,
    theme: 'sakura',
    darkMode: 'auto',
    fontScale: 1,
    reminders: { ...DEFAULT_REMINDERS },
    lastBackupAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

export function emptyDayLog(date: ISODate, now: number = Date.now()): DayLog {
  return {
    id: date,
    date,
    symptoms: [],
    moods: [],
    createdAt: now,
    updatedAt: now,
  }
}
