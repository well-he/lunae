import type { Prediction, Settings } from './types'
import { diffDays, formatCN, todayISO, type ISODate } from '@/lib/date'

export type ReminderTone = 'rose' | 'lavender' | 'milk' | 'neutral'
export type ReminderIcon = 'bell' | 'moon' | 'drop' | 'info' | 'heart' | 'backup'

export interface InAppReminder {
  id: string
  tone: ReminderTone
  icon: ReminderIcon
  title: string
  body: string
  actionLabel?: string
  actionTo?: string
}

export interface ReminderInput {
  settings: Settings
  prediction: Prediction
  today?: ISODate
  now?: Date
  hasLogToday: boolean
  logCount: number
  lastBackupAt: string | null
}

const minutesOf = (time: string): number => {
  const [h, m] = time.split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

/**
 * 站内提醒：打开 App 时在首页展示。
 * 不依赖服务器推送，锁屏隐私由“通知隐私模式”和日历导出控制。
 */
export function buildInAppReminders(input: ReminderInput): InAppReminder[] {
  const { settings, prediction, hasLogToday, logCount, lastBackupAt } = input
  const today = input.today ?? todayISO()
  const now = input.now ?? new Date()
  const reminders: InAppReminder[] = []
  const { reminders: prefs } = settings

  if (prediction.daysLate >= 7) {
    reminders.push({
      id: 'late',
      tone: 'milk',
      icon: 'info',
      title: `经期已推迟 ${prediction.daysLate} 天`,
      body: '压力、作息和体重变化都可能影响周期。如果持续推迟，或伴随明显不适，建议咨询医生。',
      actionLabel: '记录今天',
      actionTo: '/record',
    })
  }

  if (prediction.ongoingCycle) {
    const ongoingDay = diffDays(prediction.ongoingCycle.startDate, today) + 1
    if (ongoingDay >= 9) {
      const stillOnPeriod = prediction.isOnPeriod && prediction.periodDay !== null
      reminders.push({
        id: 'long-period',
        tone: 'milk',
        icon: 'heart',
        title: stillOnPeriod ? `经期已经第 ${ongoingDay} 天` : '上次经期还没有结束记录',
        body: stillOnPeriod
          ? '如果出血量大、持续时间长或伴有明显头晕，建议尽快就医。也别忘了确认经期是否已经结束。'
          : `从 ${formatCN(prediction.ongoingCycle.startDate)} 开始还没有记录结束。如果已经干净了，去确认一下，预测会更准确。`,
        actionLabel: '去确认',
        actionTo: '/record',
      })
    } else if (
      prefs.periodEnd &&
      prediction.isOnPeriod &&
      prediction.periodDay !== null &&
      prediction.periodDay >= 5
    ) {
      reminders.push({
        id: 'period-end',
        tone: 'rose',
        icon: 'drop',
        title: `经期第 ${prediction.periodDay} 天，结束了吗？`,
        body: '如果已经干净了，点一下「经期结束了」，下次预测会更准确。',
        actionLabel: '去确认',
        actionTo: '/record',
      })
    }
  } else if (
    prefs.periodEnd &&
    prediction.isOnPeriod &&
    prediction.periodDay !== null &&
    prediction.periodDay >= 5
  ) {
    reminders.push({
      id: 'period-end',
      tone: 'rose',
      icon: 'drop',
      title: `经期第 ${prediction.periodDay} 天，结束了吗？`,
      body: '如果已经干净了，点一下「经期结束了」，下次预测会更准确。',
      actionLabel: '去确认',
      actionTo: '/record',
    })
  }

  if (
    prefs.periodSoon &&
    prediction.daysUntilNext !== null &&
    prediction.daysUntilNext >= 1 &&
    prediction.daysUntilNext <= 3
  ) {
    reminders.push({
      id: 'period-soon',
      tone: 'rose',
      icon: 'bell',
      title: `预计 ${prediction.daysUntilNext} 天后来月经`,
      body: `大概在 ${formatCN(prediction.nextStart as ISODate)}。提前准备好卫生用品，别把自己安排得太满。`,
      actionLabel: '看看日历',
      actionTo: '/calendar',
    })
  }

  if (
    prefs.ovulation &&
    prediction.ovulationInCycle &&
    prediction.phase === 'ovulation' &&
    prediction.ovulationInCycle === today
  ) {
    reminders.push({
      id: 'ovulation',
      tone: 'lavender',
      icon: 'moon',
      title: '今天可能是排卵日',
      body:
        settings.goal === 'conceive'
          ? '如果正在备孕，今天值得留意。也别忘了，预测仅供参考。'
          : '留意身体的变化就好，预测不能作为避孕依据。',
      actionLabel: '记录今天',
      actionTo: '/record',
    })
  }

  if (prefs.dailyLog && !hasLogToday) {
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    if (nowMinutes >= minutesOf(prefs.dailyLogTime)) {
      reminders.push({
        id: 'daily-log',
        tone: 'neutral',
        icon: 'heart',
        title: '今天还没记录',
        body: '花 10 秒记下经量、痛经或心情吧，之后回看会很有用。',
        actionLabel: '去记录',
        actionTo: '/record',
      })
    }
  }

  if (logCount >= 5) {
    const daysSinceBackup = lastBackupAt ? diffDays(todayISO(new Date(lastBackupAt)), today) : null
    if (daysSinceBackup === null || daysSinceBackup >= 30) {
      reminders.push({
        id: 'backup',
        tone: 'neutral',
        icon: 'backup',
        title: '建议备份一次数据',
        body: '清理浏览器数据可能会删掉记录。导出本地备份，换手机也能恢复。',
        actionLabel: '去备份',
        actionTo: '/settings/data',
      })
    }
  }

  return reminders
}
