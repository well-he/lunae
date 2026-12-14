import { formatTimestamp } from '@/lib/date'

export const APP_NAME = 'Lunae 月月'
export const APP_VERSION = __APP_VERSION__
export const BUILD_TIME = __BUILD_TIME__
export const FEEDBACK_EMAIL = (import.meta.env.VITE_FEEDBACK_EMAIL ?? '').trim()

export function buildDateLabel(): string {
  return formatTimestamp(BUILD_TIME).slice(0, 10)
}

export function shortBuildTime(): string {
  return formatTimestamp(BUILD_TIME)
}
