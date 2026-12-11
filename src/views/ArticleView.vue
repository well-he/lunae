<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { ARTICLE_CATEGORIES, getArticle, relatedArticles } from '@/data/articles'

const route = useRoute()

const article = computed(() => {
  const id = route.params.id
  return typeof id === 'string' ? getArticle(id) : undefined
})

const categoryLabel = computed(() => {
  if (!article.value) return '科普'
  return ARTICLE_CATEGORIES.find((item) => item.id === article.value?.category)?.label ?? '科普'
})

const related = computed(() => (article.value ? relatedArticles(article.value) : []))
</script>

<template>
  <div class="page article-page">
    <PageHeader :title="categoryLabel" eyebrow="了解身体" fallback="/discover" />

    <template v-if="article">
      <header class="article-head">
        <span class="article-head__emoji" aria-hidden="true">{{ article.emoji }}</span>
        <div class="article-head__meta">
          <span class="badge badge--neutral">{{ categoryLabel }}</span>
          <span class="tiny">{{ article.minutes }} 分钟阅读</span>
        </div>
        <h1>{{ article.title }}</h1>
        <p class="article-head__summary">{{ article.summary }}</p>
      </header>

      <article class="article-body">
        <section v-for="(section, index) in article.sections" :key="index" class="article-section">
          <h2 v-if="section.heading">{{ section.heading }}</h2>
          <p v-if="section.body">{{ section.body }}</p>
          <ul v-if="section.bullets?.length" class="article-bullets">
            <li v-for="(bullet, bulletIndex) in section.bullets" :key="bulletIndex">
              <span class="article-bullets__dot" aria-hidden="true" />
              <span>{{ bullet }}</span>
            </li>
          </ul>
        </section>
      </article>

      <section class="card article-sources">
        <h2>参考来源</h2>
        <ul>
          <li v-for="source in article.sources" :key="source">{{ source }}</li>
        </ul>
        <p class="tiny">内容参考公开健康资料整理，仅作科普，不替代医生诊断或处方建议。</p>
      </section>

      <section v-if="related.length" class="related">
        <h2 class="section-label">继续了解</h2>
        <RouterLink
          v-for="item in related"
          :key="item.id"
          :to="`/discover/${item.id}`"
          class="related__item"
        >
          <span class="related__emoji" aria-hidden="true">{{ item.emoji }}</span>
          <span class="grow">
            <strong>{{ item.title }}</strong>
            <span class="tiny">{{ item.minutes }} 分钟</span>
          </span>
          <AppIcon name="chevron-right" :size="15" />
        </RouterLink>
      </section>

      <div class="article-actions">
        <RouterLink to="/record" class="btn">
          <AppIcon name="edit" :size="17" />
          记录今天的感受
        </RouterLink>
      </div>

      <p class="tiny article-foot">更新于 {{ article.updatedAt }} · 如有明显不适请及时就医</p>
    </template>

    <section v-else class="card not-found">
      <AppIcon name="book" :size="26" />
      <h2>这篇内容找不到了</h2>
      <p class="muted">可能链接已经更新。回到「了解身体」看看其他文章吧。</p>
      <RouterLink to="/discover" class="btn btn--sm">返回列表</RouterLink>
    </section>
  </div>
</template>

<style scoped>
.article-page {
  gap: 18px;
}

.article-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 6px;
}

.article-head__emoji {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: 20px;
  background: var(--rose-soft);
  font-size: 1.75rem;
}

.article-head__meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.article-head h1 {
  font-size: 1.5rem;
  line-height: 1.4;
}

.article-head__summary {
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--text-2);
}

.article-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.article-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.article-section h2 {
  font-size: 1.0625rem;
  padding-left: 10px;
  border-left: 3px solid var(--rose);
  line-height: 1.4;
}

.article-section p {
  font-size: 0.875rem;
  line-height: 1.9;
  color: var(--text-2);
}

.article-bullets {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.article-bullets li {
  display: flex;
  gap: 9px;
  align-items: flex-start;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--text-2);
}

.article-bullets__dot {
  width: 6px;
  height: 6px;
  flex: none;
  margin-top: 10px;
  border-radius: 50%;
  background: var(--lav);
}

.article-sources {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.article-sources h2 {
  font-size: 0.9375rem;
}

.article-sources ul {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.75rem;
  color: var(--text-2);
  line-height: 1.6;
}

.article-sources li::before {
  content: '·';
  margin-right: 6px;
  color: var(--rose);
}

.related {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.related__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--card);
  box-shadow: var(--shadow-soft);
  color: var(--text);
}

.related__emoji {
  font-size: 1.125rem;
}

.related__item strong {
  display: block;
  font-size: 0.875rem;
}

.article-actions {
  margin-top: 2px;
}

.article-foot {
  text-align: center;
  padding-bottom: 4px;
}

.not-found {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  margin-top: 20px;
  color: var(--text-2);
}
</style>
