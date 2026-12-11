import Dexie, { type Table } from 'dexie'

/** 加密后的记录：AAD 绑定到 `表名:ID`，避免跨记录替换 */
export interface EncryptedRecord {
  id: string
  enc: Uint8Array
  updatedAt: number
}

export interface KeyRecord {
  id: string
  key?: CryptoKey
  raw?: Uint8Array
}

export interface MetaRecord {
  id: string
  value: unknown
  updatedAt: number
}

export class LunaeDatabase extends Dexie {
  settings!: Table<EncryptedRecord, string>
  cycles!: Table<EncryptedRecord, string>
  logs!: Table<EncryptedRecord, string>
  keys!: Table<KeyRecord, string>
  meta!: Table<MetaRecord, string>

  constructor() {
    super('lunae')
    this.version(1).stores({
      settings: 'id',
      cycles: 'id',
      logs: 'id',
      keys: 'id',
      meta: 'id',
    })
  }
}

export const db = new LunaeDatabase()
