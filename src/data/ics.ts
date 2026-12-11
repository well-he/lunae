import type { Prediction, Settings } from '@/domain/types'
import { addDays, diffDays, formatCN, todayISO, type ISODate } from '@/lib/date'
import { projectedCycleStarts } from '@/domain/prediction'

export interface IcsOptions {
  privacy?: boolean
  count?: number
  today?: ISODate
}

const encoder = new TextEncoder()

/** RFC 5545 文本转义 */
function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

/** 75 字节折行（中文按 UTF-8 字节计算） */
function foldLine(line: string): string {
  const chunks: string[] = []
  let current = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > 73 && current) {
      chunks.push(current)
      current = ' '
      bytes = 1
    }
    current += char
    bytes += size
  }
  if (current) chunks.push(current)
  return chunks.join('\r\n')
}

function dateValue(iso: ISODate): string {
  return iso.replace(/-/g, '')
}

function timeValue(iso: ISODate, time: string): string {
  return `${dateValue(iso)}T${time.replace(':', '')}00`
}

function stampUtc(date: Date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

/**
 * 生成可导入系统日历的 .ics：
 * 未来 12 次预测经期（含提前提醒）、排卵日（可选）、每日服药提醒（可选）。
 * 预测更新后重新导出即可（同一天的事件 UID 不变，日历会覆盖而不是重复）。
 */
export function buildIcs(prediction: Prediction, settings: Settings, options: IcsOptions = {}): string {
  const privacy = options.privacy ?? settings.reminders.privacyMode
  const today = options.today ?? todayISO()
  const count = options.count ?? 12
  const stamp = stampUtc()
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lunae//Cycle Calendar//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(privacy ? '小月提醒' : 'Lunae 经期提醒')}`,
    `X-WR-CALDESC:${escapeText('由 Lunae 本地生成。预测仅供参考，不能作为避孕依据。')}`,
  ]

  const privacySummary = '小月提醒'
  const periodDescription = privacy
    ? '来自月月的私人提醒，记得照顾好自己。'
    : `预计经期开始。预测仅供参考，不能作为避孕依据。由 Lunae 于 ${formatCN(today)} 生成。`

  const starts = prediction.nextStart ? projectedCycleStarts(prediction, today, addDays(today, 400), count) : []

  starts.forEach((start) => {
    const endExclusive = addDays(start, Math.max(1, prediction.periodLength))
    lines.push(
      'BEGIN:VEVENT',
      `UID:lunae-period-${dateValue(start)}@lunae.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateValue(start)}`,
      `DTEND;VALUE=DATE:${dateValue(endExclusive)}`,
      `SUMMARY:${escapeText(privacy ? privacySummary : '经期预计开始')}`,
      `DESCRIPTION:${escapeText(periodDescription)}`,
      'TRANSP:TRANSPARENT',
      'CLASS:PRIVATE',
    )
    if (settings.reminders.periodSoon) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeText(privacy ? privacySummary : '经期快到了，记得提前准备。')}`,
        'TRIGGER:-P1D',
        'END:VALARM',
      )
    }
    lines.push('END:VEVENT')
  })

  if (settings.reminders.ovulation && prediction.cycleLength) {
    const ovulationDates = new Set<ISODate>()
    if (prediction.lastStart) {
      ovulationDates.add(addDays(prediction.lastStart, prediction.cycleLength - prediction.lutealLength))
    }
    starts.forEach((start) => {
      ovulationDates.add(addDays(start, prediction.cycleLength - prediction.lutealLength))
    })
    ovulationDates.forEach((date) => {
      if (date < today) return
      lines.push(
        'BEGIN:VEVENT',
        `UID:lunae-ovulation-${dateValue(date)}@lunae.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dateValue(date)}`,
        `DTEND;VALUE=DATE:${dateValue(addDays(date, 1))}`,
        `SUMMARY:${escapeText(privacy ? privacySummary : '预计排卵日')}`,
        `DESCRIPTION:${escapeText(
          privacy ? '来自月月的私人提醒。' : '易孕期预测仅供参考，不能作为避孕依据。',
        )}`,
        'TRANSP:TRANSPARENT',
        'CLASS:PRIVATE',
        'END:VEVENT',
      )
    })
  }

  if (settings.reminders.pill) {
    const startDate = today
    lines.push(
      'BEGIN:VEVENT',
      `UID:lunae-pill-${dateValue(startDate)}@lunae.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${timeValue(startDate, settings.reminders.pillTime)}`,
      'DURATION:PT15M',
      'RRULE:FREQ=DAILY;INTERVAL=1;COUNT=90',
      `SUMMARY:${escapeText(privacy ? privacySummary : '服药提醒')}`,
      `DESCRIPTION:${escapeText(privacy ? '来自月月的私人提醒。' : '按医嘱服药。可在 Lunae 的提醒设置中调整时间。')}`,
      'CLASS:PRIVATE',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(privacy ? privacySummary : '服药提醒')}`,
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
    )
  }

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

export function downloadIcs(prediction: Prediction, settings: Settings): string {
  const filename = `lunae-cycle-${todayISO()}.ics`
  const content = buildIcs(prediction, settings)
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  return filename
}

export function icsPreview(prediction: Prediction, settings: Settings): { title: string; when: string }[] {
  const today = todayISO()
  const starts = prediction.nextStart
    ? projectedCycleStarts(prediction, today, addDays(today, 200), 3)
    : []
  return starts.map((start) => ({
    title: settings.reminders.privacyMode ? '小月提醒' : '经期预计开始',
    when: `${formatCN(start)}（${diffDays(today, start)} 天后）`,
  }))
}
