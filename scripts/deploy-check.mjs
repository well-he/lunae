import { chromium } from 'playwright-core'
import fs from 'node:fs'

/**
 * 生产部署冒烟检查：访问已部署站点，完成首次引导，验证加密存储、Service Worker 与离线。
 * 用法：BASE_URL=http://localhost:8081 node scripts/deploy-check.mjs
 */
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:8081'
const APP_VERSION = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
fs.mkdirSync('_shots', { recursive: true })
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] })
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
})
const page = await context.newPage()

const problems = []
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
page.on('console', (msg) => {
  if (msg.type() === 'error') problems.push(`console.error: ${msg.text()}`)
})

const response = await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
console.log('status', response?.status())
console.log('title', await page.title())
console.log('onboarding', await page.locator('.ob__title').innerText())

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
await page.waitForTimeout(1500)
console.log('home', await page.locator('h1').first().innerText())
console.log('url', page.url())

// 反馈：生成并下载，确认版本与内容
await page.goto(`${BASE}/feedback`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
await page.locator('textarea').fill('部署冒烟测试：检查反馈生成与下载是否正常。')
await page.getByRole('button', { name: '生成反馈', exact: true }).click()
await page.waitForTimeout(400)
const [feedbackDownload] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: /下载反馈文件/ }).click(),
])
const feedbackPath = '_shots/deployed-feedback.txt'
await feedbackDownload.saveAs(feedbackPath)
const feedbackText = fs.readFileSync(feedbackPath, 'utf8')
console.log(
  'feedback',
  JSON.stringify({
    hasDescription: feedbackText.includes('部署冒烟测试'),
    hasVersion: feedbackText.includes(`应用版本：${APP_VERSION}`),
    hasHealthData: feedbackText.includes('经期第') || feedbackText.includes('腹痛'),
  }),
)
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)

const storage = await page.evaluate(async () => {
  const open = () =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open('lunae')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  const db = await open()
  const readAll = (store) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly')
      const req = tx.objectStore(store).getAll()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  const cycles = await readAll('cycles')
  const keys = await readAll('keys')
  db.close()
  return {
    cycles: cycles.length,
    keyType: Object.prototype.toString.call(keys[0]?.key),
    cipherType: Object.prototype.toString.call(cycles[0]?.enc),
  }
})
console.log('storage', JSON.stringify(storage))

const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  const registration = await navigator.serviceWorker.ready
  return { supported: true, active: Boolean(registration.active), scope: registration.scope }
})
console.log('service worker', JSON.stringify(sw))

await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
console.log('controlled', await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))

await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
console.log('offline home', await page.locator('h1').first().innerText().catch(() => 'MISSING'))
console.log('offline ring', await page.locator('.ring').count())
await page.screenshot({ path: '_shots/deployed-offline-home.png' })
await context.setOffline(false)

console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'NO CONSOLE ERRORS')
await browser.close()
if (problems.length) process.exitCode = 1
