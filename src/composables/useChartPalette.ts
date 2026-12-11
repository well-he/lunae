import { computed } from 'vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'

export interface ChartPalette {
  rose: string
  strong: string
  soft: string
  lav: string
  lavSoft: string
  milk: string
  text: string
  text2: string
  text3: string
  line: string
  card: string
  bg: string
}

export function useChartPalette() {
  const store = useCycleStore()
  const ui = useUiStore()

  return computed<ChartPalette>(() => {
    // 依赖主题设置，主题变化时重新读取 CSS 变量
    void store.settings.theme
    void store.settings.darkMode
    void ui.systemDark
    const style = getComputedStyle(document.documentElement)
    const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
    return {
      rose: read('--rose', '#f47c9b'),
      strong: read('--rose-strong', '#c73a63'),
      soft: read('--rose-soft', '#ffe4ec'),
      lav: read('--lav', '#b8a4e3'),
      lavSoft: read('--lav-soft', '#efe9fa'),
      milk: read('--milk', '#ffd9b8'),
      text: read('--text', '#4a3b47'),
      text2: read('--text-2', '#6b5a66'),
      text3: read('--text-3', '#9a8a96'),
      line: read('--line', '#f5e1e8'),
      card: read('--card', '#ffffff'),
      bg: read('--bg', '#fff8fa'),
    }
  })
}
