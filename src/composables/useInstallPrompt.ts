import { computed, ref } from 'vue'
import { isStandalone } from '@/lib/pwa'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null)
const installed = ref(false)
let initialized = false

export function useInstallPrompt() {
  if (typeof window !== 'undefined' && !initialized) {
    initialized = true
    installed.value = isStandalone()
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault()
      deferredPrompt.value = event as BeforeInstallPromptEvent
    })
    window.addEventListener('appinstalled', () => {
      installed.value = true
      deferredPrompt.value = null
    })
  }

  const canPrompt = computed(() => Boolean(deferredPrompt.value))

  async function promptInstall(): Promise<'accepted' | 'dismissed' | 'manual'> {
    if (!deferredPrompt.value) return 'manual'
    const event = deferredPrompt.value
    await event.prompt()
    const choice = await event.userChoice
    deferredPrompt.value = null
    return choice.outcome
  }

  return { canPrompt, installed, promptInstall }
}
