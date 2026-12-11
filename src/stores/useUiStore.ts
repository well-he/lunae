import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastTone = 'default' | 'success' | 'error'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<ToastItem[]>([])
  const systemDark = ref(false)
  const installBannerDismissed = ref(false)
  try {
    installBannerDismissed.value = localStorage.getItem('lunae-install-dismissed') === '1'
  } catch {
    /* 忽略隐私模式下的存储异常 */
  }
  let sequence = 0
  const timers = new Map<number, ReturnType<typeof setTimeout>>()

  function dismiss(id: number): void {
    const timer = timers.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.delete(id)
    }
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function toast(message: string, tone: ToastTone = 'default', duration = 2400): number {
    const id = ++sequence
    toasts.value = [...toasts.value.slice(-2), { id, message, tone }]
    const timer = setTimeout(() => dismiss(id), duration)
    timers.set(id, timer)
    return id
  }

  function setSystemDark(value: boolean): void {
    systemDark.value = value
  }

  function dismissInstallBanner(): void {
    installBannerDismissed.value = true
    try {
      localStorage.setItem('lunae-install-dismissed', '1')
    } catch {
      /* 忽略隐私模式下的存储异常 */
    }
  }

  function restoreInstallBanner(): void {
    try {
      installBannerDismissed.value = localStorage.getItem('lunae-install-dismissed') === '1'
    } catch {
      installBannerDismissed.value = false
    }
  }

  return {
    toasts,
    systemDark,
    installBannerDismissed,
    toast,
    dismiss,
    setSystemDark,
    dismissInstallBanner,
    restoreInstallBanner,
  }
})
