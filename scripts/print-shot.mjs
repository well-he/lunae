import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--disable-gpu', '--hide-scrollbars'],
})
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
const page = await context.newPage()
await page.goto('http://localhost:5173/?seed=demo', { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
await page.goto('http://localhost:5173/report', { waitUntil: 'networkidle' })
await page.waitForTimeout(600)
await page.emulateMedia({ media: 'print' })
await page.setViewportSize({ width: 794, height: 1123 })
await page.waitForTimeout(500)
const info = await page.evaluate(() => {
  const frame = document.querySelector('.app-frame')
  const tabbar = document.querySelector('.tabbar')
  const toolbar = document.querySelector('.report-toolbar')
  return {
    frameHeight: frame?.getBoundingClientRect().height,
    bodyScrollHeight: document.body.scrollHeight,
    tabbarDisplay: tabbar ? getComputedStyle(tabbar).display : 'none-element',
    toolbarDisplay: toolbar ? getComputedStyle(toolbar).display : 'none-element',
    sheetWidth: document.querySelector('.report-sheet')?.getBoundingClientRect().width,
  }
})
console.log(JSON.stringify(info))
await page.screenshot({ path: '_shots/print-report.png', fullPage: false })
await page.screenshot({ path: '_shots/print-report-full.png', fullPage: true })
await browser.close()
