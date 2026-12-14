<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
</script>

<template>
  <div class="page privacy-page">
    <PageHeader title="隐私与数据" eyebrow="Lunae 月月" fallback="/me" />

    <section class="card summary">
      <span class="summary__icon"><AppIcon name="shield" :size="22" /></span>
      <div>
        <strong>一句话总结</strong>
        <p class="muted">
          月月没有账号体系，不上传数据，不接广告。你的经期记录经 AES-256-GCM 加密后，只保存在这台设备的浏览器里。
        </p>
      </div>
    </section>

    <article class="policy">
      <section>
        <h2>1. 我们处理哪些信息</h2>
        <p>仅处理你在本机主动填写的内容：经期开始与结束日期、经量、痛经程度、症状、心情、白带、基础体温、体重、同房与避孕记录、用药和备注，以及周期长度、提醒时间等设置。</p>
        <p>这些信息由你自行选择是否记录。留空不会影响其他功能。</p>
      </section>

      <section>
        <h2>2. 数据存在哪里，怎么保护</h2>
        <p>记录在写入浏览器数据库（IndexedDB）前，会使用 Web Crypto 的 AES-256-GCM 加密。加密密钥由本机随机生成，优先以不可导出的形式保存；它不会出现在导出文件里，也不会被发送到任何服务器。</p>
        <p>页面与脚本通过 HTTPS 加载。月月不包含第三方统计、广告或数据分析脚本。</p>
      </section>

      <section>
        <h2>3. 我们不会做的事</h2>
        <ul>
          <li>不要求注册、登录，不收集手机号、邮箱、身份证或位置</li>
          <li>不读取通讯录、相册、麦克风或摄像头</li>
          <li>不把你的记录上传到服务器，也不向第三方出售或共享</li>
          <li>不在锁屏通知或日历标题中默认显示「经期」等敏感词（可在提醒设置中调整）</li>
        </ul>
      </section>

      <section>
        <h2>4. 你的权利</h2>
        <p>你可以随时查看、修改、导出和删除自己的全部数据：在「统计」导出健康报告或 CSV，在「备份与数据」导出完整备份，在「删除全部数据」一键清除。删除后无法恢复，建议操作前先备份。</p>
      </section>

      <section>
        <h2>5. 敏感个人信息与同意</h2>
        <p>经期与生殖健康信息属于敏感个人信息。首次使用时，我们会单独说明并请求你的明示同意。你可以在任何时候撤回同意——删除全部数据即等同于停止使用并清除信息。</p>
      </section>

      <section>
        <h2>6. 未成年人</h2>
        <p>如果你未满 18 周岁，建议在监护人指导下使用，并由监护人帮助你理解预测和科普内容。月月不会收集年龄、身份等可识别信息。</p>
      </section>

      <section>
        <h2>7. 提醒、通知与日历</h2>
        <p>月月不使用服务器推送。站内提醒仅在你打开 App 时显示；如果你导出 .ics 文件并导入系统日历，事件会由系统日历保存和提醒，此时数据也受系统日历的隐私保护机制约束。通知隐私模式开启后，提醒标题会显示为「小月提醒」。</p>
      </section>

      <section>
        <h2>8. 备份文件</h2>
        <p>导出的 JSON 备份是明文，目的是方便换设备或长期保存。请把它存放在只有你能访问的位置；如果设备丢失或备份泄露，他人可能读取其中的健康信息。</p>
      </section>

      <section>
        <h2>9. 第三方服务</h2>
        <p>当前版本不接入第三方登录、支付、统计或广告服务。若未来引入，会在更新说明中明确告知并再次征得同意。</p>
      </section>

      <section>
        <h2>10. 问题反馈</h2>
        <p>
          反馈内容由你在本机填写并生成，月月不会自动上传。默认附加的环境信息仅包括应用版本、构建时间、浏览器、系统、语言、屏幕尺寸、显示模式、主题和当前路由，不包含经期、症状、体温、体重等任何健康记录。
        </p>
        <p>
          只有当你主动选择复制、分享、下载文件或发送邮件时，反馈内容才会离开设备，并受你所选择的聊天工具、邮件服务或文件存储的保护。反馈草稿仅保存在本机浏览器中，可随时清空。
        </p>
      </section>

      <section>
        <h2>11. 政策更新与免责声明</h2>
        <p>本说明更新于 2026 年 12 月 14 日。若数据处理方式发生实质变化，会在 App 内提示你重新确认。</p>
        <p class="disclaimer">
          月月提供记录、预测和科普内容，不构成医疗诊断或治疗建议，也不能作为避孕依据。如有明显不适，请及时就医。
        </p>
      </section>
    </article>

    <RouterLink to="/settings/data" class="btn btn--ghost">
      <AppIcon name="shield" :size="17" />
      管理我的本地数据
    </RouterLink>

    <p class="tiny privacy-foot">Lunae 月月 · 本地优先 · 无账号 · 无广告</p>
  </div>
</template>

<style scoped>
.privacy-page {
  gap: 16px;
}

.summary {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  background: var(--rose-soft);
  box-shadow: none;
}

.summary__icon {
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--card) 55%, transparent);
  color: var(--rose-deep);
}

.summary strong {
  display: block;
  margin-bottom: 4px;
  font-size: 0.9375rem;
}

.summary p {
  font-size: 0.8125rem;
  line-height: 1.8;
}

.policy {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.policy section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.policy h2 {
  font-size: 0.9375rem;
  line-height: 1.5;
}

.policy p {
  font-size: 0.8125rem;
  line-height: 1.85;
  color: var(--text-2);
}

.policy ul {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.8125rem;
  line-height: 1.75;
  color: var(--text-2);
}

.policy li {
  position: relative;
  padding-left: 14px;
}

.policy li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 10px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--rose);
}

.disclaimer {
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--bg-soft);
}

.privacy-foot {
  text-align: center;
  padding-bottom: 4px;
}
</style>
