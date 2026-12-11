import { chromium } from 'playwright-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
const page = await context.newPage()
const problems = []
page.on('pageerror', (error) => problems.push(error.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') problems.push(msg.text())
})

const response = await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
console.log('status', response?.status())
console.log('title', await page.title())

const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href')
console.log('manifest href', manifestHref)
const manifest = await page.evaluate(async (href) => {
  const res = await fetch(href)
  return { status: res.status, body: await res.json() }
}, manifestHref)
console.log('manifest name', manifest.body.name)
console.log('manifest display', manifest.body.display)
console.log('manifest icons', manifest.body.icons.map((icon) => `${icon.src}:${icon.sizes}:${icon.purpose ?? 'any'}`).join(', '))
console.log('manifest theme', manifest.body.theme_color)
console.log('manifest status', manifest.status)

const icons = await Promise.all(
  manifest.body.icons.map(async (icon) => {
    const res = await page.request.get(`${BASE}${icon.src}`)
    return `${icon.src}=${res.status()}`
  }),
)
console.log('icon fetch', icons.join(' '))

const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  const registration = await navigator.serviceWorker.ready
  return {
    supported: true,
    active: Boolean(registration.active),
    scope: registration.scope,
    controller: Boolean(navigator.serviceWorker.controller),
  }
})
console.log('service worker', JSON.stringify(sw))

// 触发一次刷新让 SW 接管当前页面
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(800)
const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller))
console.log('controlled after reload', controlled)

// 离线访问缓存的应用外壳
await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
const offlineTitle = await page.title()
const bodyText = await page.locator('body').innerText()
const ringVisible = (await page.locator('.ring').count()) > 0
console.log('offline title', offlineTitle)
console.log('offline ring visible', ringVisible)
console.log('offline body snippet', bodyText.slice(0, 80).replace(/\n/g, ' | '))
await page.screenshot({ path: '_shots/pwa-offline.png' })
await context.setOffline(false)

// 离线导航到另一个路由（外壳缓存）
await page.goto(`${BASE}/discover`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
console.log('offline discover heading', await page.locator('h1').first().innerText().catch(() => 'MISSING'))

console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'NO CONSOLE ERRORS')
await browser.close()
if (problems.length) process.exitCode = 1
