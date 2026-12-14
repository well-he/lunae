import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const outDir = path.resolve('_shots')
const APP_VERSION = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--disable-gpu', '--hide-scrollbars'],
})

const problems = []
const results = []

function check(name, condition, detail = '') {
  results.push(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
  if (!condition) problems.push(name)
}

async function newPage(context) {
  const page = await context.newPage()
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console.error: ${msg.text()}`)
  })
  return page
}

// ---------------- 演示数据上下文 ----------------
const demoContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
})
const page = await newPage(demoContext)
await page.goto(`${BASE}/?seed=demo`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)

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
      const request = tx.objectStore(store).getAll()
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  const logs = await readAll('logs')
  const keys = await readAll('keys')
  db.close()
  return {
    logCount: logs.length,
    encType: Object.prototype.toString.call(logs[0]?.enc),
    keyType: Object.prototype.toString.call(keys[0]?.key),
    hasRawKey: Boolean(keys[0]?.raw),
    hasPlainNote: logs.some((row) => JSON.stringify(row).includes('热敷')),
  }
})
check('记录已加密落盘', storage.logCount > 0 && storage.encType.includes('Uint8Array'), JSON.stringify(storage))
check('密钥不可导出', storage.keyType.includes('CryptoKey') && !storage.hasPlainNote, storage.keyType)

check('首页标题', (await page.locator('h1').first().innerText()) === '今天感觉怎么样？')
const ringLabel = await page.locator('.ring').getAttribute('aria-label')
check('周期环无障碍标签', Boolean(ringLabel?.includes('经期第 2 天')), ringLabel ?? '')
await page.screenshot({ path: path.join(outDir, 'verify-home.png') })

// 日历：检查易孕期/排卵日标记
await page.goto(`${BASE}/calendar`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
const days = await page.$$eval('.day', (nodes) =>
  nodes.map((node) => ({
    label: node.getAttribute('aria-label') ?? '',
    cls: node.className,
  })),
)
const ovulation = days.find((day) => day.cls.includes('day--ovulation'))
const fertileDays = days.filter((day) => day.cls.includes('day--fertile'))
let predicted = days.find((day) => day.cls.includes('day--predicted'))
for (let month = 0; month < 3 && !predicted; month += 1) {
  await page.getByRole('button', { name: '下个月' }).click()
  await page.waitForTimeout(400)
  const nextDays = await page.$$eval('.day', (nodes) =>
    nodes.map((node) => ({ label: node.getAttribute('aria-label') ?? '', cls: node.className })),
  )
  predicted = nextDays.find((day) => day.cls.includes('day--predicted'))
}
await page.getByRole('button', { name: '回到今天' }).click()
await page.waitForTimeout(400)
check('排卵日标记', Boolean(ovulation), ovulation?.cls ?? '')
check('易孕期标记', fertileDays.length >= 4, `${fertileDays.length} 天`)
check('预测经期标记', Boolean(predicted), predicted?.cls ?? '')
await page.screenshot({ path: path.join(outDir, 'verify-calendar.png') })

// 补记经期：选择当前月份里两个非经期日期，避免依赖具体日期
await page.getByRole('button', { name: '补记经期' }).click()
await page.waitForTimeout(300)
const pickIndices = await page.$$eval('.day', (nodes) =>
  nodes
    .map((node, index) => ({ index, cls: node.className }))
    .filter(
      (item) =>
        !item.cls.includes('day--outside') &&
        !item.cls.includes('day--period') &&
        !item.cls.includes('day--predicted'),
    )
    .slice(0, 2)
    .map((item) => item.index),
)
if (pickIndices.length < 2) throw new Error('日历中没有足够的空闲日期用于补记测试')
await page.locator('.day').nth(pickIndices[0]).click()
await page.locator('.day').nth(pickIndices[1]).click()
const selectedText = await page.locator('.backfill-bar strong').innerText()
check('补记选择计数', selectedText.includes('2'), selectedText)
await page.getByRole('button', { name: '确认补记' }).click()
await page.waitForTimeout(900)
check('补记成功提示', await page.locator('.toast').first().isVisible())
await page.screenshot({ path: path.join(outDir, 'verify-backfill.png') })

// 记录页：修改并保存
await page.goto(`${BASE}/record`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
const headache = page.getByRole('button', { name: '头痛', exact: true })
await headache.click()
await page.waitForTimeout(400)
check('修改后出现浮动保存', await page.locator('.record-fab').isVisible())
await page.screenshot({ path: path.join(outDir, 'verify-record-dirty.png') })
await page.locator('.record-fab').click()
await page.waitForTimeout(800)
check('记录保存提示', await page.locator('.toast').first().isVisible())
await page.locator('.more__toggle').click()
await page.waitForTimeout(300)
const moreExpanded = (await page.locator('.more__toggle').getAttribute('aria-expanded')) === 'true'
if (!moreExpanded) {
  await page.locator('.more__toggle').click()
  await page.waitForTimeout(300)
}
check('更多记录可展开', await page.locator('.more__body').isVisible())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(800)
const pressed = await page.getByRole('button', { name: '头痛', exact: true }).getAttribute('aria-pressed')
check('记录持久化', pressed === 'true', `aria-pressed=${pressed}`)
await page.screenshot({ path: path.join(outDir, 'verify-record.png') })

// 首页结束经期
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
await page.getByRole('button', { name: '经期结束了' }).click()
await page.waitForTimeout(400)
const sheetTitle = await page.locator('.sheet__panel h2').innerText()
check('结束经期面板', sheetTitle.includes('经期结束'), sheetTitle)
await page.locator('.sheet__foot .btn').last().click()
await page.waitForTimeout(900)
const ringLabel2 = await page.locator('.ring').getAttribute('aria-label')
check('结束后周期环更新', Boolean(ringLabel2 && !ringLabel2.includes('经期第')), ringLabel2 ?? '')

// 统计页与 ECharts
await page.goto(`${BASE}/stats`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1600)
const charts = await page.locator('.chart canvas').count()
check('统计图表渲染', charts >= 3, `${charts} charts`)
await page.screenshot({ path: path.join(outDir, 'verify-stats.png') })

// 问题反馈：填写、生成、下载，并确认不包含健康记录
await page.goto(`${BASE}/feedback`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
await page.getByRole('button', { name: '界面显示', exact: true }).click()
await page.locator('.form-card select').selectOption('日历')
await page.locator('textarea').fill('测试反馈：日历切换月份时偶尔卡顿，希望帮忙看看。')
await page.waitForTimeout(300)
await page.screenshot({ path: path.join(outDir, 'verify-feedback-page.png') })
await page.getByRole('button', { name: '生成反馈', exact: true }).click()
await page.waitForTimeout(500)
check('反馈发送面板', await page.locator('.sheet__panel').isVisible())
await page.screenshot({ path: path.join(outDir, 'verify-feedback.png') })
const [feedbackDownload] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: /下载反馈文件/ }).click(),
])
const feedbackPath = path.resolve(outDir, 'feedback.txt')
await feedbackDownload.saveAs(feedbackPath)
const feedbackText = fs.readFileSync(feedbackPath, 'utf8')
check(
  '反馈报告内容',
  feedbackText.includes('测试反馈') &&
    feedbackText.includes('类型：界面显示') &&
    feedbackText.includes(`应用版本：${APP_VERSION}`),
)
check(
  '反馈不含健康数据',
  !feedbackText.includes('腹痛') && !feedbackText.includes('经期第') && !feedbackText.includes('36.5'),
)

// 主题：深夜模式
await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /主题皮肤/ }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /深夜模式/ }).click()
await page.waitForTimeout(600)
const theme = await page.evaluate(() => document.documentElement.dataset.theme)
check('深夜主题生效', theme === 'night', String(theme))
await page.screenshot({ path: path.join(outDir, 'verify-night-me.png') })
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(600)
await page.screenshot({ path: path.join(outDir, 'verify-night-home.png') })

// 恢复樱花粉
await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /主题皮肤/ }).click()
await page.waitForTimeout(250)
await page.getByRole('button', { name: /樱花粉/ }).click()
await page.waitForTimeout(400)

// 备份导出
await page.goto(`${BASE}/settings/data`, { waitUntil: 'networkidle' })
const [backupDownload] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: /导出备份文件/ }).click(),
])
const backupPath = path.resolve('_shots', 'backup.json')
await backupDownload.saveAs(backupPath)
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
check('备份导出内容', backup.app === 'lunae' && Array.isArray(backup.cycles) && backup.cycles.length > 0)

// ICS 导出
await page.goto(`${BASE}/me`, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /同步提醒到系统日历/ }).click()
await page.waitForTimeout(300)
const [icsDownload] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: '生成 .ics', exact: true }).click(),
])
const icsPath = path.resolve('_shots', 'calendar.ics')
await icsDownload.saveAs(icsPath)
const ics = fs.readFileSync(icsPath, 'utf8')
check('ICS 生成', ics.startsWith('BEGIN:VCALENDAR') && ics.includes('END:VCALENDAR'))
check('ICS 隐私标题', ics.includes('SUMMARY:小月提醒'))

// 备份恢复：先新增一次经期，再用备份覆盖
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
await page.getByRole('button', { name: '大姨妈来了' }).click()
await page.waitForTimeout(300)
await page.locator('.sheet__foot .btn').last().click()
await page.waitForTimeout(700)
const skipQuick = page.getByRole('button', { name: '跳过' })
if (await skipQuick.isVisible()) await skipQuick.click()
await page.waitForTimeout(500)

await page.goto(`${BASE}/settings/data`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
const beforeRestore = await page.locator('.vault__stats > div').first().locator('strong').innerText()
await page.setInputFiles('input[type="file"]', backupPath)
await page.waitForTimeout(500)
check('恢复确认面板', await page.locator('.sheet__panel').isVisible())
await page.getByRole('button', { name: '确认恢复' }).click()
await page.waitForTimeout(1200)
const afterRestore = await page.locator('.vault__stats > div').first().locator('strong').innerText()
check(
  '备份恢复周期数',
  afterRestore === String(backup.cycles.length) && beforeRestore !== afterRestore,
  `${beforeRestore} -> ${afterRestore}，备份 ${backup.cycles.length}`,
)

// CSV 导出
const [csvDownload] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: /每日记录 CSV/ }).click(),
])
const csvPath = path.resolve('_shots', 'logs.csv')
await csvDownload.saveAs(csvPath)
const csv = fs.readFileSync(csvPath, 'utf8')
check('CSV 导出', csv.startsWith('\uFEFF') && csv.includes('日期') && csv.includes('腹痛'))

// PDF 报告
await page.goto(`${BASE}/report`, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)
const pdfPath = path.resolve('_shots', 'report.pdf')
await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' } })
const pdfHeader = fs.readFileSync(pdfPath).subarray(0, 5).toString()
check('健康报告 PDF', pdfHeader === '%PDF-', pdfHeader)
await page.screenshot({ path: path.join(outDir, 'verify-report-print.png') })

// 桌面端外壳
const desktop = await browser.newContext({ viewport: { width: 1280, height: 960 }, deviceScaleFactor: 1, locale: 'zh-CN' })
const desktopPage = await newPage(desktop)
await desktopPage.goto(`${BASE}/?seed=demo`, { waitUntil: 'networkidle' })
await desktopPage.waitForTimeout(1200)
await desktopPage.screenshot({ path: path.join(outDir, 'verify-desktop.png') })

// ---------------- 首次使用引导 ----------------
const fresh = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
})
const ob = await newPage(fresh)
await ob.goto(`${BASE}/welcome`, { waitUntil: 'networkidle' })
await ob.waitForTimeout(800)
check('引导首屏', (await ob.locator('.ob__title').innerText()).includes('每一次经期'))
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-1.png') })

await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(400)
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(600)
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-2.png') })
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(500)
check('进入目的选择', (await ob.locator('.goal').count()) === 4)
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-goal.png') })
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(500)
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-date.png') })
await ob.getByRole('button', { name: '记不清' }).click()
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(500)
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-cycle.png') })
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(500)
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-reminders.png') })
await ob.locator('.ob__foot .btn:not(.ob__back)').click()
await ob.waitForTimeout(500)
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-consent.png') })
const finish = ob.locator('.ob__foot .btn:not(.ob__back)')
check('未勾选时不可完成', await finish.isDisabled())
await ob.locator('.consent input').check()
await finish.click()
await ob.waitForTimeout(1500)
check('完成引导进入首页', ob.url().endsWith('/') || ob.url().includes('/#'), ob.url())
check('首页可访问', (await ob.locator('h1').first().innerText()) === '今天感觉怎么样？')
await ob.screenshot({ path: path.join(outDir, 'verify-onboarding-done.png') })

// 空数据首页
await ob.goto(`${BASE}/calendar`, { waitUntil: 'networkidle' })
await ob.waitForTimeout(500)
await ob.screenshot({ path: path.join(outDir, 'verify-empty-calendar.png') })

// 首次引导：选择今天为上次经期开始
const dated = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
})
const dp = await newPage(dated)
await dp.goto(`${BASE}/welcome`, { waitUntil: 'networkidle' })
await dp.waitForTimeout(600)
const nextBtn = dp.locator('.ob__foot .btn:not(.ob__back)')
// 欢迎 3 页 → 目的 → 日期
for (let i = 0; i < 3; i += 1) {
  await nextBtn.click()
  await dp.waitForTimeout(350)
}
await nextBtn.click()
await dp.waitForTimeout(350)
await dp.getByRole('button', { name: '今天', exact: true }).click()
await nextBtn.click()
await dp.waitForTimeout(350)
await nextBtn.click()
await dp.waitForTimeout(350)
await nextBtn.click()
await dp.waitForTimeout(350)
await dp.locator('.consent input').check()
await nextBtn.click()
await dp.waitForTimeout(1200)
check('引导完成并记录经期开始', (await dp.locator('.ring').getAttribute('aria-label'))?.includes('经期第 1 天'), await dp.locator('.ring').getAttribute('aria-label'))
await dp.screenshot({ path: path.join(outDir, 'verify-first-period-home.png') })

// 删除全部数据
const wipeContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
})
const wipe = await newPage(wipeContext)
await wipe.goto(`${BASE}/?seed=demo`, { waitUntil: 'networkidle' })
await wipe.waitForTimeout(900)
await wipe.goto(`${BASE}/settings/data`, { waitUntil: 'networkidle' })
await wipe.getByRole('button', { name: /删除全部数据/ }).click()
await wipe.waitForTimeout(300)
await wipe.locator('.ack input').check()
await wipe.getByRole('button', { name: '确认删除全部' }).click()
await wipe.waitForTimeout(1200)
check('删除后回到欢迎页', wipe.url().includes('/welcome'), wipe.url())
const remaining = await wipe.evaluate(async () => {
  const request = indexedDB.open('lunae')
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const count = await new Promise((resolve, reject) => {
    const tx = db.transaction('logs', 'readonly')
    const req = tx.objectStore('logs').count()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return count
})
check('删除后记录为空', remaining === 0, `logs=${remaining}`)

console.log(results.join('\n'))
console.log(problems.length ? `\nPROBLEMS (${problems.length}):\n${problems.join('\n')}` : '\nALL CHECKS PASSED')

await browser.close()
if (problems.length) process.exitCode = 1
