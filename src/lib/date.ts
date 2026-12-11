/**
 * 日期工具：全部使用本地时区的 `YYYY-MM-DD` 字符串，避免时区 / DST 误差。
 * 内部计算以正午的本地 Date 为锚点，跨天差值用 UTC 日序号计算。
 */

export type ISODate = string

export const WEEKDAYS_CN = ['日', '一', '二', '三', '四', '五', '六'] as const

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 86_400_000

const pad2 = (n: number) => String(n).padStart(2, '0')

export function isValidISO(value: unknown): value is ISODate {
  if (typeof value !== 'string') return false
  const m = ISO_RE.exec(value)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const date = new Date(y, mo - 1, d, 12)
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
}

export function toISO(date: Date): ISODate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** 解析为本地正午，规避夏令时边界导致的偏移 */
export function parseISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0)
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now)
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = parseISO(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

function utcDayNumber(iso: ISODate): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / DAY_MS
}

/** to - from 的天数（可为负） */
export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round(utcDayNumber(to) - utcDayNumber(from))
}

export function daysUntil(iso: ISODate, today: ISODate = todayISO()): number {
  return diffDays(today, iso)
}

export function compareISO(a: ISODate, b: ISODate): number {
  return a === b ? 0 : a < b ? -1 : 1
}

export function minISO(a: ISODate, b: ISODate): ISODate {
  return a <= b ? a : b
}

export function maxISO(a: ISODate, b: ISODate): ISODate {
  return a >= b ? a : b
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = []
  if (from > to) return out
  let cursor = from
  // 上限保护，避免异常数据造成死循环
  for (let i = 0; i < 4000 && cursor <= to; i += 1) {
    out.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return out
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0, 12).getDate()
}

export function startOfMonthISO(year: number, month: number): ISODate {
  return `${year}-${pad2(month)}-01`
}

export function endOfMonthISO(year: number, month: number): ISODate {
  return `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`
}

export function weekdayIndex(iso: ISODate): number {
  return parseISO(iso).getDay()
}

export interface MonthCell {
  date: ISODate
  inMonth: boolean
  day: number
}

/** 周日开头的 6×7 月视图网格 */
export function monthMatrix(year: number, month: number): MonthCell[] {
  const first = startOfMonthISO(year, month)
  const lead = weekdayIndex(first)
  const total = 42
  const cells: MonthCell[] = []
  const gridStart = addDays(first, -lead)
  for (let i = 0; i < total; i += 1) {
    const date = addDays(gridStart, i)
    const day = Number(date.slice(8, 10))
    cells.push({ date, inMonth: date.slice(0, 7) === `${year}-${pad2(month)}`, day })
  }
  return cells
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const zero = year * 12 + (month - 1) + delta
  return { year: Math.floor(zero / 12), month: (zero % 12) + 1 }
}

export function monthLabel(year: number, month: number): string {
  return `${year}年${month}月`
}

export function formatCN(iso: ISODate): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${m}月${d}日`
}

export function formatCNFull(iso: ISODate): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}年${m}月${d}日`
}

export function formatShortWeekday(iso: ISODate): string {
  return `周${WEEKDAYS_CN[weekdayIndex(iso)]}`
}

/** 今天 / 明天 / 昨天 / M月D日 */
export function relativeDayLabel(iso: ISODate, today: ISODate = todayISO()): string {
  const delta = diffDays(today, iso)
  if (delta === 0) return '今天'
  if (delta === 1) return '明天'
  if (delta === -1) return '昨天'
  if (delta === 2) return '后天'
  if (delta === -2) return '前天'
  return formatCN(iso)
}

/** “还有 12 天” / “已过 3 天” / “就是今天” */
export function humanCountdown(iso: ISODate, today: ISODate = todayISO()): string {
  const delta = diffDays(today, iso)
  if (delta === 0) return '就是今天'
  if (delta > 0) return `还有 ${delta} 天`
  return `已过 ${Math.abs(delta)} 天`
}

export function nowTimeHHmm(now: Date = new Date()): string {
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
}

export function formatTimestamp(value: string | number | Date): string {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}
