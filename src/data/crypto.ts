import { db } from './db'

const ALGORITHM = 'AES-GCM'
const KEY_LENGTH = 256
const IV_BYTES = 12
const KEY_ID = 'lunae-local-key-v1'

let cachedKey: Promise<CryptoKey> | null = null

export function isCryptoAvailable(): boolean {
  return (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.subtle !== 'undefined' &&
    typeof globalThis.crypto.subtle.encrypt === 'function'
  )
}

function requireCrypto(): SubtleCrypto {
  if (!isCryptoAvailable()) {
    throw new Error('当前环境不支持加密存储（需要 HTTPS 或 localhost）')
  }
  return globalThis.crypto.subtle
}

async function createKey(): Promise<CryptoKey> {
  const subtle = requireCrypto()
  // 优先保存不可导出的 CryptoKey；IndexedDB 支持结构化克隆 CryptoKey
  const nonextractable = await subtle.generateKey({ name: ALGORITHM, length: KEY_LENGTH }, false, [
    'encrypt',
    'decrypt',
  ])
  try {
    await db.keys.put({ id: KEY_ID, key: nonextractable })
    return nonextractable
  } catch {
    // 极少数浏览器无法持久化 CryptoKey：退回保存原始密钥字节
    const extractable = await subtle.generateKey({ name: ALGORITHM, length: KEY_LENGTH }, true, [
      'encrypt',
      'decrypt',
    ])
    const raw = new Uint8Array(await subtle.exportKey('raw', extractable))
    await db.keys.put({ id: KEY_ID, raw })
    return subtle.importKey('raw', raw, ALGORITHM, false, ['encrypt', 'decrypt'])
  }
}

export function getKey(): Promise<CryptoKey> {
  if (!cachedKey) {
    cachedKey = (async () => {
      const record = await db.keys.get(KEY_ID)
      if (record?.key) return record.key
      if (record?.raw) {
        return requireCrypto().importKey(
          'raw',
          record.raw as unknown as BufferSource,
          ALGORITHM,
          false,
          ['encrypt', 'decrypt'],
        )
      }
      return createKey()
    })()
  }
  return cachedKey
}

function concatIvAndCipher(iv: Uint8Array, cipher: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(cipher)
  const out = new Uint8Array(iv.byteLength + bytes.byteLength)
  out.set(iv, 0)
  out.set(bytes, iv.byteLength)
  return out
}

/** 加密任意可 JSON 序列化的值，AAD 绑定记录 ID */
export async function encryptJson(value: unknown, aad: string): Promise<Uint8Array> {
  const subtle = requireCrypto()
  const key = await getKey()
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const data = new TextEncoder().encode(JSON.stringify(value))
  const cipher = await subtle.encrypt(
    { name: ALGORITHM, iv, additionalData: new TextEncoder().encode(aad) },
    key,
    data,
  )
  return concatIvAndCipher(iv, cipher)
}

export async function decryptJson<T>(payload: Uint8Array, aad: string): Promise<T> {
  const subtle = requireCrypto()
  const key = await getKey()
  const bytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload as ArrayBuffer)
  if (bytes.byteLength <= IV_BYTES) throw new Error('加密数据损坏')
  const iv = bytes.slice(0, IV_BYTES)
  const cipher = bytes.slice(IV_BYTES)
  const plain = await subtle.decrypt(
    { name: ALGORITHM, iv, additionalData: new TextEncoder().encode(aad) },
    key,
    cipher,
  )
  return JSON.parse(new TextDecoder().decode(plain)) as T
}
