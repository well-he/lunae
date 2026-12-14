<script setup lang="ts">
import { computed } from 'vue'

type IconName =
  | 'home'
  | 'calendar'
  | 'plus'
  | 'chart'
  | 'user'
  | 'chevron-right'
  | 'chevron-left'
  | 'chevron-down'
  | 'close'
  | 'check'
  | 'droplet'
  | 'sparkles'
  | 'moon'
  | 'sun'
  | 'heart'
  | 'bell'
  | 'info'
  | 'lock'
  | 'download'
  | 'upload'
  | 'trash'
  | 'file'
  | 'edit'
  | 'arrow-left'
  | 'alert'
  | 'clock'
  | 'shield'
  | 'book'
  | 'settings'
  | 'palette'
  | 'install'
  | 'share'
  | 'refresh'
  | 'calendar-plus'
  | 'cloud'
  | 'bug'
  | 'copy'

const props = withDefaults(
  defineProps<{
    name: IconName | string
    size?: number
    strokeWidth?: number
  }>(),
  { size: 22, strokeWidth: 1.8 },
)

const ICONS: Record<string, string> = {
  home: '<path d="M4 11.2 12 4l8 7.2V20a1 1 0 0 1-1 1h-4.8v-6H9.8v6H5a1 1 0 0 1-1-1z"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  'calendar-plus':
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chart: '<path d="M5 20V11M12 20V5M19 20v-7"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>',
  'chevron-right': '<path d="M9 5l7 7-7 7"/>',
  'chevron-left': '<path d="M15 5l-7 7 7 7"/>',
  'chevron-down': '<path d="M5 9l7 7 7-7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  droplet: '<path d="M12 3.5c3.4 4 6 7 6 10.2A6 6 0 0 1 6 13.7C6 10.5 8.6 7.5 12 3.5z"/>',
  sparkles:
    '<path d="M11 3.5l1.7 4.6L17.3 10l-4.6 1.7L11 16.3 9.3 11.7 4.7 10l4.6-1.9z"/><path d="M18 15l.9 2.4 2.4.9-2.4.9L18 21.6l-.9-2.4-2.4-.9 2.4-.9z"/>',
  moon: '<path d="M20 14.4A8.5 8.5 0 0 1 9.6 4 8.6 8.6 0 1 0 20 14.4z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>',
  heart: '<path d="M12 20s-7.6-4.7-7.6-10A4.6 4.6 0 0 1 12 6.9 4.6 4.6 0 0 1 19.6 10c0 5.3-7.6 10-7.6 10z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2.5h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.4"/>',
  lock: '<rect x="5" y="10" width="14" height="10.5" rx="3"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>',
  download: '<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 20.5v-11M7.5 13.5 12 9l4.5 4.5M5 4.5h14"/>',
  trash:
    '<path d="M4.5 6.5h15M9.5 6.5V4h5v2.5M7 6.5l.8 13.5h8.4L17 6.5M10 10.5v6M14 10.5v6"/>',
  file: '<path d="M7 3.5h7l4 4V21H7z"/><path d="M14 3.5V8h4M10 13h5M10 17h5"/>',
  edit: '<path d="M4 20h4.2L20 8.2 15.8 4 4 15.8z"/><path d="M13.8 6l4.2 4.2"/>',
  'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  alert: '<path d="M12 4 3 20h18z"/><path d="M12 9.5v4.5M12 17.2v.3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M8 7h8M8 11h6"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  palette:
    '<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2.1-1 1.6-2.1-.5-1.1 0-2.1 1.5-2.1H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.6" cy="11.4" r=".9"/><circle cx="10" cy="7.8" r=".9"/><circle cx="14.4" cy="7.8" r=".9"/>',
  install: '<rect x="4" y="3" width="16" height="18" rx="3.2"/><path d="M12 8v7M9 12l3 3 3-3"/>',
  share: '<path d="M12 15.5V4M8 8l4-4 4 4M5 13v6.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V13"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20.5 4v5h-5"/>',
  cloud: '<path d="M7 18.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17.2 9h.3a4.5 4.5 0 0 1 .5 9H7z"/>',
  bug: '<rect x="8" y="8" width="8" height="11" rx="4"/><path d="M8 11H4M20 11h-4M8 16H4M20 16h-4M9.5 5.5 11 8M14.5 5.5 13 8M12 8v11"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v6.5A2.5 2.5 0 0 0 6 15h3"/>',
}

const inner = computed(() => ICONS[props.name] ?? ICONS.info)
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <g v-html="inner" />
  </svg>
</template>
