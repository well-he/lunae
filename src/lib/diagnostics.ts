import type { FeedbackEnvironment } from '@/domain/feedback'
import { APP_VERSION, BUILD_TIME } from './appInfo'
import { isStandalone } from './pwa'

export function browserLabel(userAgent = navigator.userAgent): string {
  const ua = userAgent
  if (/MicroMessenger/i.test(ua)) return '微信内置浏览器'
  if (/Edg\//i.test(ua)) return 'Edge'
  if (/OPR\//i.test(ua)) return 'Opera'
  if (/SamsungBrowser\//i.test(ua)) return 'Samsung Internet'
  if (/Firefox\//i.test(ua)) return 'Firefox'
  if (/CriOS\//i.test(ua)) return 'Chrome (iOS)'
  if (/FxiOS\//i.test(ua)) return 'Firefox (iOS)'
  const chrome = ua.match(/Chrome\/(\d+)/i)
  if (chrome) return `Chrome ${chrome[1]}`
  const safari = ua.match(/Version\/(\d+).*Safari/i)
  if (safari) return `Safari ${safari[1]}`
  return '未知浏览器'
}

export function platformLabel(userAgent = navigator.userAgent): string {
  const ua = userAgent
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS'
  if (/Android/i.test(ua)) return 'Android'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS'
  if (/Linux/i.test(ua)) return 'Linux'
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
  return uaData?.platform || '未知系统'
}

/** 只收集环境信息，不读取任何经期/症状/体温等健康数据 */
export function collectFeedbackEnvironment(route: string): FeedbackEnvironment {
  return {
    version: APP_VERSION,
    buildTime: BUILD_TIME,
    route,
    browser: browserLabel(),
    platform: platformLabel(),
    language: navigator.language || '未知',
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    pixelRatio: window.devicePixelRatio || 1,
    displayMode: isStandalone() ? '已安装（独立窗口）' : '浏览器标签页',
    online: navigator.onLine ? '在线' : '离线',
    theme: document.documentElement.dataset.theme ?? 'sakura',
    generatedAt: new Date().toISOString(),
  }
}
