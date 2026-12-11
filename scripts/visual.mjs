import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const outDir = path.resolve('_shots')
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--disable-gpu', '--hide-scrollbars'],
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
})
const page = await context.newPage()
page.on('pageerror', (error) => console.log('[pageerror]', error.message))

async function open(route, wait = 900) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(wait)
}

async function scrollTo(offset) {
  await page.evaluate((top) => {
    document.querySelector('.app-scroll')?.scrollTo({ top, behavior: 'instant' })
  }, offset)
  await page.waitForTimeout(500)
}

async function shot(name) {
  await page.screenshot({ path: path.join(outDir, `${name}.png`) })
  console.log('shot', name)
}

await open('/?seed=demo', 1400)
await shot('visual-home-top')
await scrollTo(520)
await shot('visual-home-bottom')

await open('/record')
await shot('visual-record-top')
await page.getByRole('button', { name: '乳房胀痛', exact: true }).click()
await page.waitForTimeout(300)
await shot('visual-record-dirty')
await scrollTo(760)
await page.locator('.more__toggle').click()
await page.waitForTimeout(400)
if ((await page.locator('.more__toggle').getAttribute('aria-expanded')) === 'false') {
  await page.locator('.more__toggle').click()
  await page.waitForTimeout(300)
}
await scrollTo(900)
await shot('visual-record-more')
await scrollTo(1500)
await shot('visual-record-bottom')

await open('/stats', 1800)
await scrollTo(560)
await shot('visual-stats-mid')
await scrollTo(1200)
await shot('visual-stats-lower')
await scrollTo(2000)
await shot('visual-stats-bottom')

await open('/me')
await scrollTo(620)
await shot('visual-me-mid')
await scrollTo(1400)
await shot('visual-me-bottom')

await open('/report')
await scrollTo(520)
await shot('visual-report-mid')
await scrollTo(1240)
await shot('visual-report-bottom')

// 其他主题
await open('/me')
await page.getByRole('button', { name: /主题皮肤/ }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /薰衣草紫/ }).click()
await page.waitForTimeout(500)
await open('/')
await shot('visual-theme-lavender')
await open('/me')
await page.getByRole('button', { name: /主题皮肤/ }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /奶茶杏/ }).click()
await page.waitForTimeout(500)
await open('/')
await shot('visual-theme-milktea')
await open('/me')
await page.getByRole('button', { name: /主题皮肤/ }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /樱花粉/ }).click()
await page.waitForTimeout(400)

// 引导日期步（空输入）
const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'zh-CN' })
const ob = await fresh.newPage()
await ob.goto(`${BASE}/welcome`, { waitUntil: 'networkidle' })
await ob.waitForTimeout(600)
await ob.screenshot({ path: path.join(outDir, 'visual-onboarding-1.png') })
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(300)
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(400)
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(400)
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(500)
await ob.screenshot({ path: path.join(outDir, 'visual-onboarding-date.png') })
console.log('shot visual-onboarding-date')

// 桌面端多页
const desktop = await browser.newContext({ viewport: { width: 1280, height: 940 }, deviceScaleFactor: 1, locale: 'zh-CN' })
const dp = await desktop.newPage()
await dp.goto(`${BASE}/?seed=demo`, { waitUntil: 'networkidle' })
await dp.waitForTimeout(1200)
for (const [route, name] of [['/', 'desktop-home'], ['/calendar', 'desktop-calendar'], ['/stats', 'desktop-stats']]) {
  await dp.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
  await dp.waitForTimeout(route === '/stats' ? 1800 : 900)
  await dp.screenshot({ path: path.join(outDir, `${name}.png`) })
  console.log('shot', name)
}

await browser.close()
