import { chromium } from 'playwright-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:4173'
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
const page = await context.newPage()
page.on('pageerror', (error) => console.log('[pageerror]', error.message))

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
const next = page.locator('.ob__foot .btn:not(.ob__back)')
for (let i = 0; i < 3; i += 1) {
  await next.click()
  await page.waitForTimeout(250)
}
for (let i = 0; i < 4; i += 1) {
  await next.click()
  await page.waitForTimeout(300)
}
await page.locator('.consent input').check()
await next.click()
await page.waitForTimeout(1200)
console.log('after onboarding url', page.url())
console.log('home h1', await page.locator('h1').first().innerText())
console.log('sw controller', await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))

// 等待 service worker 缓存完成
await page.waitForTimeout(1500)
await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
console.log('offline home h1', await page.locator('h1').first().innerText().catch(() => 'MISSING'))
console.log('offline ring', await page.locator('.ring').count())
await page.screenshot({ path: '_shots/pwa-offline-home.png' })

await page.goto(`${BASE}/stats`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
console.log('offline stats h1', await page.locator('h1').first().innerText().catch(() => 'MISSING'))
await page.goto(`${BASE}/discover`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1000)
console.log('offline discover h1', await page.locator('h1').first().innerText().catch(() => 'MISSING'))
await context.setOffline(false)
await browser.close()
