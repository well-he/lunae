import { db, type EncryptedRecord } from './db'
import { decryptJson, encryptJson } from './crypto'
import type { Cycle, DayLog, Settings } from '@/domain/types'
import { sanitizeCycle, sanitizeLog, sanitizeSettings, sanitizeVault, type SanitizedVault } from '@/domain/validation'
import { normalizeCycles } from '@/domain/periods'
import { todayISO } from '@/lib/date'

const aad = (table: string, id: string) => `${table}:${id}`
const SETTINGS_ID = 'me'

export interface LoadedVault {
  settings: Settings | null
  cycles: Cycle[]
  logs: DayLog[]
  corrupt: number
}

async function decryptAll<T>(
  table: string,
  records: EncryptedRecord[],
  mapper: (value: unknown) => T | null,
): Promise<{ items: T[]; corrupt: number }> {
  let corrupt = 0
  const items: T[] = []
  await Promise.all(
    records.map(async (record) => {
      try {
        const value = await decryptJson<unknown>(record.enc, aad(table, record.id))
        const item = mapper(value)
        if (item) items.push(item)
        else corrupt += 1
      } catch {
        corrupt += 1
      }
    }),
  )
  return { items, corrupt }
}

export async function loadVault(): Promise<LoadedVault> {
  const [settingsRecord, cycleRecords, logRecords] = await Promise.all([
    db.settings.get(SETTINGS_ID),
    db.cycles.toArray(),
    db.logs.toArray(),
  ])

  let settings: Settings | null = null
  let corrupt = 0
  if (settingsRecord) {
    try {
      const value = await decryptJson<unknown>(settingsRecord.enc, aad('settings', SETTINGS_ID))
      settings = sanitizeSettings(value)
    } catch {
      corrupt += 1
    }
  }

  const [cyclesResult, logsResult] = await Promise.all([
    decryptAll('cycles', cycleRecords, sanitizeCycle),
    decryptAll('logs', logRecords, sanitizeLog),
  ])
  corrupt += cyclesResult.corrupt + logsResult.corrupt

  const cycles = normalizeCycles(cyclesResult.items, todayISO())
  const logs = logsResult.items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  return { settings, cycles, logs, corrupt }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const enc = await encryptJson(settings, aad('settings', SETTINGS_ID))
  await db.settings.put({ id: SETTINGS_ID, enc, updatedAt: Date.now() })
}

export async function saveCycles(cycles: readonly Cycle[]): Promise<void> {
  const encrypted = await Promise.all(
    cycles.map(async (cycle) => ({
      id: cycle.id,
      enc: await encryptJson(cycle, aad('cycles', cycle.id)),
      updatedAt: cycle.updatedAt,
    })),
  )
  await db.transaction('rw', db.cycles, async () => {
    await db.cycles.clear()
    if (encrypted.length) await db.cycles.bulkPut(encrypted)
  })
}

export async function saveLog(log: DayLog): Promise<void> {
  const enc = await encryptJson(log, aad('logs', log.id))
  await db.logs.put({ id: log.id, enc, updatedAt: log.updatedAt })
}

export async function deleteLog(id: string): Promise<void> {
  await db.logs.delete(id)
}

/** 用一份完整数据替换本地数据（恢复备份） */
export async function replaceVault(data: SanitizedVault): Promise<void> {
  const [settingsEnc, cycleRecords, logRecords] = await Promise.all([
    encryptJson(data.settings, aad('settings', SETTINGS_ID)),
    Promise.all(
      data.cycles.map(async (cycle) => ({
        id: cycle.id,
        enc: await encryptJson(cycle, aad('cycles', cycle.id)),
        updatedAt: cycle.updatedAt,
      })),
    ),
    Promise.all(
      data.logs.map(async (log) => ({
        id: log.id,
        enc: await encryptJson(log, aad('logs', log.id)),
        updatedAt: log.updatedAt,
      })),
    ),
  ])

  await db.transaction('rw', [db.settings, db.cycles, db.logs], async () => {
    await db.settings.clear()
    await db.settings.put({ id: SETTINGS_ID, enc: settingsEnc, updatedAt: Date.now() })
    await db.cycles.clear()
    if (cycleRecords.length) await db.cycles.bulkPut(cycleRecords)
    await db.logs.clear()
    if (logRecords.length) await db.logs.bulkPut(logRecords)
  })
}

export async function clearVault(): Promise<void> {
  await db.transaction('rw', [db.settings, db.cycles, db.logs, db.meta], async () => {
    await db.settings.clear()
    await db.cycles.clear()
    await db.logs.clear()
    await db.meta.clear()
  })
}

export function parseImportedVault(input: unknown): SanitizedVault | null {
  return sanitizeVault(input)
}
