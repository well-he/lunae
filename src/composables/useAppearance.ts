import { computed, watchEffect } from 'vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'

const THEME_COLORS: Record<string, string> = {
  sakura: '#FFF8FA',
  lavender: '#FAF8FF',
  milktea: '#FFFBF6',
  night: '#171219',
}

export function useAppearance() {
  const store = useCycleStore()
  const ui = useUiStore()

  const resolvedTheme = computed(() => {
    if (store.settings.theme === 'night') return 'night'
    if (store.settings.darkMode === 'dark') return 'night'
    if (store.settings.darkMode === 'auto' && ui.systemDark) return 'night'
    return store.settings.theme
  })

  watchEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolvedTheme.value
    root.dataset.mode = resolvedTheme.value === 'night' ? 'dark' : 'light'
    root.style.setProperty('--font-scale', String(store.settings.fontScale || 1))
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', THEME_COLORS[resolvedTheme.value] ?? '#FFF8FA')
    try {
      localStorage.setItem('lunae-theme', resolvedTheme.value)
      localStorage.setItem('lunae-font-scale', String(store.settings.fontScale || 1))
    } catch {
      /* 忽略 */
    }
  })

  return { resolvedTheme }
}
