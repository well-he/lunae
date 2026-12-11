import { registerSW } from 'virtual:pwa-register'

type Updater = (reloadPage?: boolean) => Promise<void>

let updateSW: Updater | null = null

export function setupServiceWorker(handlers: {
  onNeedRefresh: () => void
  onOfflineReady: () => void
}): void {
  if (import.meta.env.DEV) return
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh: handlers.onNeedRefresh,
    onOfflineReady: handlers.onOfflineReady,
    onRegisterError(error: unknown) {
      console.warn('[lunae] service worker registration failed', error)
    },
  })
}

export async function applyUpdate(): Promise<void> {
  if (updateSW) await updateSW(true)
  else window.location.reload()
}
