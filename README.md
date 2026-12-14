# Lunae 月月 · 生理期记录

> 温柔、私密、懂你的经期记录与健康陪伴。数据经 AES-256-GCM 加密后只保存在本机，无账号、无上传、无广告。

基于项目中的《生理期记录 App 需求文档（PRD）》与 5 张 UI 原型图实现的 PWA（Vue 3 + Vite），可安装到主屏幕、离线使用。

<table>
  <tr>
    <td><img src="./docs/screenshots/home.png" width="240" alt="首页周期环" /></td>
    <td><img src="./docs/screenshots/calendar.png" width="240" alt="经期日历" /></td>
    <td><img src="./docs/screenshots/record.png" width="240" alt="每日记录" /></td>
  </tr>
  <tr>
    <td align="center">首页 · 周期环与预测</td>
    <td align="center">日历 · 经期/易孕期/排卵</td>
    <td align="center">记录 · 10 秒打卡</td>
  </tr>
  <tr>
    <td><img src="./docs/screenshots/stats.png" width="240" alt="统计图表" /></td>
    <td><img src="./docs/screenshots/night.png" width="240" alt="深夜模式" /></td>
    <td><img src="./docs/screenshots/onboarding.png" width="240" alt="首次引导" /></td>
  </tr>
  <tr>
    <td align="center">统计 · 周期与症状趋势</td>
    <td align="center">深夜模式</td>
    <td align="center">首次引导</td>
  </tr>
</table>

<p align="center">
  <img src="./docs/screenshots/feedback.png" width="260" alt="问题反馈" /><br />
  <sub>问题 / BUG 反馈 · 本地生成报告，可选择分享、复制、下载或邮件发送</sub>
</p>

## 快速开始

要求 Node.js 20.19+（推荐 22 / 24）与 npm。

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # 生产构建（含类型检查），输出 dist/
npm run preview      # 本地预览生产包
npm run docker:up    # 或用 Docker 生产部署到 http://localhost:8081
```

> 本地加密依赖 Web Crypto，必须通过 **HTTPS 或 localhost** 打开；用局域网 HTTP 地址访问会提示「本地加密存储不可用」。

开发预览数据：开发模式下访问 `/?seed=demo` 会写入 9 个周期、65 天演示记录，方便查看图表与状态。生产构建不会启用该入口（`import.meta.env.DEV` 保护）。

## 已实现功能

### 首页（周期总览）
- 260px 周期环：月经期 / 卵泡期 / 排卵期 / 黄体期分段、当前位置标记、当前阶段与天数。
- 下次经期、排卵日预测卡片；易孕期区间；周期波动大时展示预测区间。
- 一键「大姨妈来了 / 经期结束了」：支持今天、昨天、自定义日期；开始后可顺手记录经量与症状（10 秒完成）。
- 今日心情快捷打卡、按阶段轮换的每日小贴士。
- 站内提醒：经期将至、经期结束确认、长时间未结束、推迟 7 天、每日记录、备份提醒；不依赖服务器推送。
- 安装到主屏幕提示、PWA 离线提示。

### 日历
- 月视图：实际经期（实心）、预测经期（虚线）、排卵日、易孕期、今日描边、记录小圆点。
- 左右滑动 / 箭头切换月份、回到今天、记录日期详情。
- 批量选择日期补记经期，连续日期自动合并为一次经期，并可与已有周期合并。
- 单日移除经期标记（不会删除当天的经量/心情记录）。

### 每日记录
- 经期状态（开始 / 持续 / 结束 / 不在经期）。
- 经量、0–4 级痛经滑杆、12 种症状、6 种心情。
- 更多：白带、基础体温、体重、同房与避孕、用药、200 字备注。
- 有修改时出现浮动保存按钮与页尾保存；离开页面前提示未保存；支持按日期补记。

### 统计与报告
- 平均周期 / 平均经期 / 规律度；周期长度柱状图（ECharts）、经期天数、痛经与心情趋势、症状排行、心情分布、阶段洞察。
- 健康报告：A4 打印版，含基本信息、近 12 个周期表格、症状/情绪、用药与备注、周期预测；打印对话框中「另存为 PDF」即可保存或发给医生。
- 每日记录导出 CSV（带 BOM，Excel 可直接打开，并防护公式注入）。

### 发现 / 我的 / 引导
- 10 篇科普（周期、护理、饮食、运动、痛经、就医信号），标注参考来源与免责声明。
- 我的：周期参数、使用目的、4 套主题（樱花粉/薰衣草紫/奶茶杏/深夜模式）、深色模式与字号、提醒开关与时间、.ics 日历导出、备份/恢复、CSV、删除全部数据、隐私说明、安装指引。
- 首次引导：3 页欢迎 → 使用目的 → 上次经期日期（可跳过）→ 周期设置（含黄体期高级设置）→ 提醒 → 隐私明示同意；完成后申请持久化存储。

### 问题 / BUG 反馈
- 入口：我的 → 问题与建议反馈；关于页也有入口。
- 填写问题类型、发生页面、标题、详细描述和可选联系方式；草稿自动保存在本机，可随时清空。
- 可选附加环境信息：应用版本、构建时间、浏览器、系统、语言、视口、显示模式、主题和当前路由；**不包含任何经期、症状、体温等健康记录**，生成前可在页面里预览。
- 生成反馈后可选择：分享到其他 App（Web Share）、复制内容、下载 `.txt` 文件；若构建时配置了 `VITE_FEEDBACK_EMAIL`，还会出现「发送邮件」入口。
- 月月不会自动上传反馈；只有你主动分享、复制、下载或发邮件时，内容才会离开设备。

### PWA / 离线 / 隐私
- `vite-plugin-pwa` 生成 manifest 与 Service Worker，预缓存应用、图表与图标，支持离线打开；有更新时提示刷新。
- 无账号、无后端、无第三方统计或广告脚本。
- 记录写入 IndexedDB 前使用 **AES-256-GCM** 加密；密钥本机生成，优先以不可导出的 `CryptoKey` 保存在 IndexedDB；每条记录以 `表名:ID` 作为 AAD，避免跨记录替换。
- 本地备份 JSON（明文，便于换机，界面会提示妥善保管）、恢复、CSV、一键删除；`navigator.storage.persist()` 降低数据被清理概率。

### 可选配置：反馈收件邮箱

未配置时，反馈页面提供分享 / 复制 / 下载，由你自行发送给开发者。配置邮箱后，会多一个「发送邮件」入口：

```bash
# bash / zsh
VITE_FEEDBACK_EMAIL=feedback@example.com npm run build

# PowerShell
$env:VITE_FEEDBACK_EMAIL = "feedback@example.com"; npm run build
```

该值会打进前端产物，**不要放密码或私密地址**；留空则完全隐藏邮件入口。

## 预测算法

代码位于 [`src/domain/prediction.ts`](./src/domain/prediction.ts)，纯函数、可测试：

1. 由相邻经期开始日计算周期长度，过滤 15–60 天的异常值。
2. 记录 ≥ 3 个完整长度时，对最近 6 个长度做加权平均（越近权重越高，权重 1..6）；不足 3 个时使用设置的平均周期。
3. 经期长度取最近 6 个已结束经期的加权平均；无数据时使用设置值。
4. 排卵日 = 预测下次经期开始日 − 黄体期（默认 14 天）；易孕期 = 排卵日前 5 天至后 1 天。
5. 标准差 > 7 天时标记「波动较大」，展示预测区间（±标准差向上取整）。
6. 超过预测日 7 天未记录时提示推迟并建议关注；所有预测界面均注明「不能作为避孕依据」。

## 技术栈

- Vue 3.5 + TypeScript + Vite 7
- Pinia（状态）、Vue Router（路由与首次引导守卫）
- Dexie 4 / IndexedDB（加密记录）、Web Crypto（AES-256-GCM）
- ECharts（按需引入，统计页懒加载）
- vite-plugin-pwa / Workbox（manifest、离线缓存、更新提示）
- Vitest（单元测试）、Playwright Core（复用本机 Chrome 的端到端验证）

### 目录

```
src/
├─ domain/        # 类型、日期之外的纯业务：预测、周期编辑、统计、提醒、贴士、校验
├─ data/          # Dexie、加密、仓库、备份/CSV、ICS、科普内容、演示数据
├─ stores/        # 周期状态与 UI 状态
├─ views/         # 首页、日历、记录、统计、我的、引导、发现、报告、数据、隐私、反馈、关于
├─ components/    # 周期环、TabBar、BottomSheet、图表、开关、Toast 等
├─ composables/   # 外观主题、图表配色、Teleport 目标、安装提示
├─ styles/        # 设计令牌（4 主题）与基础样式
└─ pwa/           # Service Worker 注册与更新
tests/            # 日期、预测、周期编辑、提醒、反馈、备份/ICS/CSV（59 个用例）
scripts/          # 图标生成、可视化与端到端验证脚本
```

## 测试与验证

```bash
npm test                    # 59 个单元测试
npm run typecheck           # vue-tsc
npm run build               # 生产构建

# 端到端（需先启动 npm run dev）
node scripts/verify.mjs     # 交互、加密落盘、反馈、备份恢复、CSV、PDF、引导、删除全部数据
node scripts/visual.mjs     # 多页面/滚动/主题截图 → _shots/
node scripts/print-shot.mjs # 打印版报告截图

# PWA（需先 npm run build && npm run preview -- --port 4173）
node scripts/pwa-check.mjs  # manifest、图标、SW、离线加载
node scripts/pwa-offline-home.mjs  # 完成引导后，离线打开首页 / 统计 / 发现

# 已部署站点冒烟检查（默认 http://localhost:8081）
node scripts/deploy-check.mjs
```

`verify.mjs` 覆盖的断言包括：周期环无障碍文案、日历实际/预测/排卵/易孕标记、补记合并、记录持久化、结束经期、3 个 ECharts 图表、深夜主题、IndexedDB 中无明文备注、密钥类型为 `CryptoKey`、备份恢复、CSV、PDF 文件头、引导流程、删除后数据为空等。

## 部署

项目是纯静态 PWA，没有后端；记录只存在用户浏览器的 IndexedDB 中。部署只需要托管 `dist/`，并配置 SPA 路由回退与 HTTPS。

### 本机 Docker（当前已部署）

```bash
npm run docker:up      # 等价于 docker compose up -d --build
# 打开 http://localhost:8081
npm run docker:logs    # 查看容器日志
npm run docker:down    # 停止并移除容器
```

- 镜像：`lunae:1.1.0`，基于 `nginx:alpine`，直接托管宿主机构建好的 `dist/`（`docker:up` 会先执行 `npm run build`）。
- 这种方式不依赖 Node 构建镜像，内网/离线环境只需提前准备 `nginx:alpine`。
- Nginx 配置见 [`deploy/nginx.conf`](./deploy/nginx.conf)：SPA fallback、gzip、静态资源长期缓存、`index.html`/`sw.js` 不缓存、CSP 与安全响应头。
- 容器无持久化卷：经期数据在用户浏览器里，不在服务器上，重建容器不会丢用户数据。

### Vercel

仓库已包含 [`vercel.json`](./vercel.json)（构建命令、输出目录、filesystem + SPA 回退、缓存与安全头）：

```bash
npx vercel --prod
```

或在 Vercel 控制台导入仓库，Framework 选择 Vite，Build Command `npm run build`，Output Directory `dist`。

### Netlify

仓库已包含 [`netlify.toml`](./netlify.toml) 与 `public/_redirects`：

```bash
npm run build
npx netlify deploy --prod --dir=dist
```

或连接 Git 仓库，构建命令 `npm run build`，发布目录 `dist`。

### Cloudflare Pages

- Build command：`npm run build`
- Build output directory：`dist`
- `public/_redirects` 会被复制到 `dist`，用于 `/* /index.html 200` 的 SPA 回退。

> **HTTPS 是硬要求**：AES-256-GCM 依赖 Web Crypto，只在 HTTPS 或 localhost 下可用。用局域网 HTTP 地址访问会提示「本地加密存储不可用」。Vercel / Netlify / Cloudflare Pages 默认提供 HTTPS；自建 Nginx 请配置证书或放在 HTTPS 反向代理之后。

### 持续集成

[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) 在 push / PR 时执行：安装依赖 → `typecheck` → `test` → `build`，并保留 7 天构建产物。

## 设计还原

- 以 390×844 原型为基准，桌面端居中为 430px 手机框；内容区、TabBar、安全区均已适配。
- 主色 `#F47C9B`、按钮/打卡 `#C73A63`、薰衣草 `#B8A4E3`、奶杏 `#FFD9B8`、背景 `#FFF8FA`；卡片圆角 20px、胶囊按钮、柔和粉色阴影、装饰圆形光斑均按原型实现。
- 4 套主题通过 CSS 变量切换，深夜模式对比度单独校准；字号支持 0.9× / 1× / 1.15×。

## 已知限制与后续

- 健康报告 PDF 通过浏览器打印生成，不内置 PDF 库；不同系统的打印对话框略有差异。
- 按 PRD 不依赖服务器推送：提醒为站内横幅 + .ics 导入系统日历；未实现后台定时通知。
- 未做多语言（PRD 首发仅简体中文）；未接入医生审核流程，科普内容标注公开资料来源，不宣称医疗背书。
- 预测是估算，不构成医疗建议，也不能作为避孕依据。

---

Lunae 月月 · 本地优先 · 无账号 · 无广告
