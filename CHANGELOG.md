# Changelog

本项目遵循语义化版本。日期格式为 `YYYY-MM-DD`。

## [1.0.0] - 2026-12-11

### Added

- 首页：周期环、阶段文案、下次经期 / 排卵日 / 易孕期预测、一键经期开始 / 结束、日期补记、心情快打卡、每日贴士、站内提醒。
- 日历：实际经期、预测经期、排卵日、易孕期、记录小圆点；月切换与滑动；批量补记与合并；单日详情。
- 每日记录：经期状态、经量、痛经滑杆、症状、心情、白带、体温、体重、同房/避孕、用药、备注。
- 统计：平均周期/经期、规律度、周期与经期柱状图、痛经与心情折线、症状排行、心情分布、洞察。
- 健康报告打印版（可另存 PDF）、每日记录 CSV、.ics 日历、JSON 本地备份/恢复、删除全部数据。
- 首次引导（欢迎轮播、目的、上次经期、周期设置、提醒、隐私同意）。
- 隐私：IndexedDB + AES-256-GCM，CryptoKey 不可导出；无账号、无后端、无第三方统计。
- PWA：manifest、图标、Service Worker 离线缓存、更新提示、持久化存储申请。
- 4 套主题（樱花粉 / 薰衣草紫 / 奶茶杏 / 深夜模式）、深色模式与字号设置。

### Deployment

- Dockerfile（nginx:alpine + 预构建 dist）、docker-compose（8081）、`deploy/nginx.conf`。
- Vercel / Netlify / Cloudflare Pages 配置与 SPA 回退。
- GitHub Actions CI（typecheck / test / build）。
- Playwright 端到端、PWA 与生产部署冒烟脚本。

### Verification

- `vue-tsc` 通过。
- Vitest 53 个用例通过。
- 生产构建与离线加载验证通过。
