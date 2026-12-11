import type { Cycle, DayLog, Settings } from '@/domain/types'
import { sanitizeVault, type SanitizedVault } from '@/domain/validation'
import { dischargeLabel, flowLabel, moodLabel, symptomLabel } from '@/domain/options'
import { todayISO } from '@/lib/date'

export interface BackupFile {
  app: 'lunae'
  schema: 1
  exportedAt: string
  settings: Settings
  cycles: Cycle[]
  logs: DayLog[]
}

export function buildBackup(data: { settings: Settings; cycles: Cycle[]; logs: DayLog[] }): BackupFile {
  return {
    app: 'lunae',
    schema: 1,
    exportedAt: new Date().toISOString(),
    settings: data.settings,
    cycles: data.cycles,
    logs: data.logs,
  }
}

export function serializeBackup(file: BackupFile): string {
  return JSON.stringify(file, null, 2)
}

export type BackupParseResult =
  | { ok: true; data: SanitizedVault; exportedAt: string | null }
  | { ok: false; error: string }

export function parseBackup(text: string): BackupParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: '文件不是有效的 JSON，可能下载不完整。' }
  }
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: '备份文件格式不正确。' }
  }
  const record = raw as Record<string, unknown>
  if (record.app !== undefined && record.app !== 'lunae') {
    return { ok: false, error: '这不是 Lunae 的备份文件。' }
  }
  if (record.schema !== undefined && (typeof record.schema !== 'number' || record.schema > 1)) {
    return { ok: false, error: '备份文件来自更新版本的 Lunae，请先更新 App。' }
  }

  const payload = record.data && typeof record.data === 'object' ? record.data : record
  const data = sanitizeVault(payload)
  if (!data) return { ok: false, error: '备份内容无法识别。' }
  if (!Array.isArray((payload as Record<string, unknown>).cycles) && !Array.isArray((payload as Record<string, unknown>).logs)) {
    return { ok: false, error: '备份里没有周期或记录数据。' }
  }
  return {
    ok: true,
    data,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : null,
  }
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function downloadText(filename: string, text: string, type = 'text/plain;charset=utf-8'): void {
  downloadBlob(filename, new Blob([text], { type }))
}

export function downloadBackup(data: { settings: Settings; cycles: Cycle[]; logs: DayLog[] }): string {
  const file = buildBackup(data)
  const filename = `lunae-backup-${todayISO()}.json`
  downloadText(filename, serializeBackup(file), 'application/json;charset=utf-8')
  return filename
}

function csvCell(value: unknown): string {
  if (value === undefined || value === null) return ''
  let text = String(value)
  // 防止 CSV 公式注入（Excel 会把 = + - @ 开头的内容当作公式）
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function buildLogsCsv(logs: readonly DayLog[]): string {
  const header = [
    '日期',
    '经量',
    '痛经(0-4)',
    '症状',
    '心情',
    '白带',
    '体温(℃)',
    '体重(kg)',
    '同房',
    '避孕',
    '用药',
    '备注',
  ]
  const rows = logs
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((log) =>
      [
        log.date,
        log.flow ? flowLabel(log.flow) : '',
        log.pain ?? '',
        log.symptoms.map(symptomLabel).join('、'),
        log.moods.map(moodLabel).join('、'),
        log.discharge ? dischargeLabel(log.discharge) : '',
        log.temperature ?? '',
        log.weight ?? '',
        log.intimacy?.had ? '是' : '',
        log.intimacy?.had ? (log.intimacy.protected === true ? '是' : log.intimacy.protected === false ? '否' : '未记录') : '',
        (log.meds ?? []).join('、'),
        log.note ?? '',
      ]
        .map(csvCell)
        .join(','),
    )
  // BOM 让 Excel 正确识别 UTF-8
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}`
}

export function downloadLogsCsv(logs: readonly DayLog[]): string {
  const filename = `lunae-logs-${todayISO()}.csv`
  downloadBlob(filename, new Blob([buildLogsCsv(logs)], { type: 'text/csv;charset=utf-8' }))
  return filename
}
