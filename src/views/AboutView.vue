<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { APP_VERSION, buildDateLabel } from '@/lib/appInfo'

const version = APP_VERSION
const buildDate = buildDateLabel()
</script>

<template>
  <div class="page about-page">
    <PageHeader title="关于月月" eyebrow="Lunae" fallback="/me" />

    <section class="hero">
      <div class="hero__logo" aria-hidden="true">
        <AppIcon name="moon" :size="38" />
      </div>
      <div class="hero__text">
        <h1>Lunae 月月</h1>
        <p class="muted">温柔、私密的生理期记录与健康陪伴</p>
        <p class="tiny">v{{ version }} · {{ buildDate }}</p>
      </div>
    </section>

    <section class="card story">
      <h2>为什么做月月</h2>
      <p>
        很多女生都有过这样的时刻：记不清上次是什么时候，担心是不是推迟了，痛经的时候说不清到底有多痛，又不想把身体数据交给一个需要注册、满是广告的 App。
      </p>
      <p>
        月月想做一件很小的事：让你在 10 秒内完成一次记录，看见自己的节律，然后在这个过程里被温柔对待。它不评判你的周期是否标准，也不制造焦虑。
      </p>
    </section>

    <section class="feature-list">
      <div class="feature">
        <span class="feature__icon"><AppIcon name="droplet" :size="18" /></span>
        <div>
          <strong>轻松记录</strong>
          <p class="tiny">经量、痛经、症状、心情，任选一项都能保存。</p>
        </div>
      </div>
      <div class="feature">
        <span class="feature__icon"><AppIcon name="sparkles" :size="18" /></span>
        <div>
          <strong>越记越准的预测</strong>
          <p class="tiny">记录 3 个周期后，用你自己的加权平均来推算，而不是一个固定答案。</p>
        </div>
      </div>
      <div class="feature">
        <span class="feature__icon"><AppIcon name="lock" :size="18" /></span>
        <div>
          <strong>数据只属于你</strong>
          <p class="tiny">AES-256-GCM 本地加密，无账号、无上传、无广告。</p>
        </div>
      </div>
      <div class="feature">
        <span class="feature__icon"><AppIcon name="book" :size="18" /></span>
        <div>
          <strong>不制造焦虑的科普</strong>
          <p class="tiny">经期护理、饮食、运动与就医信号，参考公开健康资料整理。</p>
        </div>
      </div>
    </section>

    <section class="card tech">
      <h2>技术与数据</h2>
      <ul>
        <li><span>客户端</span><span>Vue 3 + Vite PWA</span></li>
        <li><span>本地存储</span><span>IndexedDB（Dexie）</span></li>
        <li><span>加密</span><span>Web Crypto AES-256-GCM</span></li>
        <li><span>图表</span><span>ECharts</span></li>
        <li><span>后端</span><span>无服务器，静态托管</span></li>
      </ul>
      <p class="tiny">
        作为 PWA，月月可以添加到主屏幕、离线使用。清除浏览器数据会删除本地记录，请定期在「备份与数据」导出备份。
      </p>
    </section>

    <section class="card disclaimer">
      <div class="disclaimer__head">
        <AppIcon name="info" :size="17" />
        <strong>医疗免责声明</strong>
      </div>
      <p class="tiny">
        月月的周期预测基于历史记录推算，可能存在误差，不能作为避孕依据，也不替代医生诊断。科普内容仅作一般健康参考。如果出现异常出血、剧烈疼痛、晕厥或其他明显不适，请及时就医。
      </p>
    </section>

    <div class="about-links">
      <RouterLink to="/feedback" class="btn btn--ghost">
        <AppIcon name="bug" :size="17" />
        问题与建议反馈
      </RouterLink>
      <RouterLink to="/privacy" class="btn btn--ghost">
        <AppIcon name="shield" :size="17" />
        隐私与数据说明
      </RouterLink>
      <RouterLink to="/settings/data" class="btn btn--ghost">
        <AppIcon name="download" :size="17" />
        备份与恢复
      </RouterLink>
    </div>

    <p class="tiny about-foot">用一点温柔，陪你了解自己的身体。</p>
  </div>
</template>

<style scoped>
.about-page {
  gap: 16px;
}

.hero {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 4px 4px;
}

.hero__logo {
  width: 76px;
  height: 76px;
  flex: none;
  border-radius: 26px;
  display: grid;
  place-items: center;
  color: #fff;
  background: linear-gradient(140deg, #f9a3ba, #c73a63);
  box-shadow: 0 16px 34px rgba(199, 58, 99, 0.28);
}

.hero__text h1 {
  font-size: 1.5rem;
  letter-spacing: 0.01em;
}

.hero__text p {
  margin-top: 3px;
}

.story {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.story h2 {
  font-size: 1rem;
}

.story p {
  font-size: 0.8125rem;
  line-height: 1.9;
  color: var(--text-2);
}

.feature-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 2px 4px;
}

.feature {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.feature__icon {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.feature strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 2px;
}

.tech {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tech h2 {
  font-size: 1rem;
}

.tech ul {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tech li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.8125rem;
  color: var(--text-2);
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--line);
}

.tech li span:last-child {
  color: var(--text);
  text-align: right;
}

.disclaimer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--milk-soft);
  box-shadow: none;
}

.disclaimer__head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  color: var(--milk-deep);
}

.about-links {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.about-foot {
  text-align: center;
  padding: 4px 0 8px;
}
</style>
