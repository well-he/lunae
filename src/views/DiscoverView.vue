<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { ARTICLES, ARTICLE_CATEGORIES, type ArticleCategory } from '@/data/articles'

const router = useRouter()

type Filter = ArticleCategory | 'all'

const active = ref<Filter>('all')
const filtered = computed(() => {
  const list =
    active.value === 'all'
      ? ARTICLES.filter((article) => !article.featured)
      : ARTICLES.filter((article) => article.category === active.value)
  return list
})
const featured = computed(() => ARTICLES.find((article) => article.featured) ?? ARTICLES[0])
const categoryLabel = (category: ArticleCategory): string =>
  ARTICLE_CATEGORIES.find((item) => item.id === category)?.label ?? '科普'

function openArticle(id: string): void {
  router.push(`/discover/${id}`)
}
</script>

<template>
  <div class="page discover-page">
    <PageHeader title="了解身体" eyebrow="经期科普" fallback="/me" />

    <header class="discover-head">
      <h1>先懂自己，<br />再谈照顾</h1>
      <p class="muted">
        关于周期、疼痛和情绪的基础知识。内容参考公开健康资料整理，只作科普，不替代医生诊断。
      </p>
    </header>

    <button
      type="button"
      class="alert-card"
      @click="openArticle(featured.id)"
    >
      <span class="alert-card__icon"><AppIcon name="alert" :size="20" /></span>
      <span class="grow">
        <strong>{{ featured.title }}</strong>
        <span class="alert-card__text">{{ featured.summary }}</span>
      </span>
      <AppIcon name="chevron-right" :size="16" />
    </button>

    <div class="filters" role="tablist" aria-label="文章分类">
      <button
        v-for="category in ARTICLE_CATEGORIES"
        :key="category.id"
        type="button"
        role="tab"
        class="filter"
        :class="{ 'filter--on': active === category.id }"
        :aria-selected="active === category.id"
        @click="active = category.id"
      >
        {{ category.label }}
      </button>
    </div>

    <div class="article-list">
      <article v-for="article in filtered" :key="article.id" class="article-card">
        <button type="button" class="article-card__button" @click="openArticle(article.id)">
          <span class="article-card__emoji" aria-hidden="true">{{ article.emoji }}</span>
          <span class="grow article-card__body">
            <span class="article-card__meta">
              {{ categoryLabel(article.category) }} · {{ article.minutes }} 分钟
            </span>
            <strong>{{ article.title }}</strong>
            <span class="article-card__summary">{{ article.summary }}</span>
          </span>
          <AppIcon name="chevron-right" :size="16" class="article-card__arrow" />
        </button>
      </article>
    </div>

    <section class="disclaimer card">
      <div class="disclaimer__head">
        <AppIcon name="info" :size="18" />
        <strong>关于这些内容</strong>
      </div>
      <p class="tiny">
        文章参考 NHS、ACOG、Mayo Clinic 等公开健康资料与中国居民膳食指南整理，仅用于健康科普。每个人的身体状况不同，出现明显不适请及时就医，不要仅依据文章自行判断或用药。
      </p>
    </section>

    <p class="tiny discover-foot">内容会持续更新 · 预测与科普均不替代医生诊断</p>
  </div>
</template>

<style scoped>
.discover-page {
  gap: 16px;
}

.discover-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 6px;
}

.discover-head h1 {
  font-size: 1.75rem;
  line-height: 1.35;
}

.discover-head p {
  font-size: 0.8125rem;
  line-height: 1.75;
}

.alert-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 14px;
  border: 0;
  border-radius: 20px;
  background: var(--milk-soft);
  color: var(--text);
  text-align: left;
  font: inherit;
}

.alert-card__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 12px;
  background: color-mix(in srgb, var(--card) 55%, transparent);
  color: var(--milk-deep);
}

.alert-card strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 2px;
}

.alert-card__text {
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--text-2);
}

.filters {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  margin: 0 -2px;
  scrollbar-width: none;
}

.filters::-webkit-scrollbar {
  display: none;
}

.filter {
  flex: none;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--rose-line);
  background: var(--card);
  color: var(--text-2);
  font-size: 0.8125rem;
  white-space: nowrap;
  transition:
    background 0.18s,
    color 0.18s,
    border-color 0.18s;
}

.filter--on {
  background: var(--rose-strong);
  border-color: var(--rose-strong);
  color: #fff;
  font-weight: 700;
}

html[data-theme='night'] .filter--on {
  color: #2a0d17;
}

.article-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.article-card {
  background: var(--card);
  border-radius: 20px;
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.article-card__button {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 14px;
  border: 0;
  background: transparent;
  color: var(--text);
  text-align: left;
  font: inherit;
}

.article-card__button:active {
  background: var(--bg-soft);
}

.article-card__emoji {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 14px;
  background: var(--rose-soft);
  font-size: 1.25rem;
}

.article-card__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.article-card__meta {
  font-size: 0.6875rem;
  color: var(--rose-strong);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.article-card__body strong {
  font-size: 0.9375rem;
  line-height: 1.45;
}

.article-card__summary {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--text-2);
}

.article-card__arrow {
  flex: none;
  margin-top: 4px;
  color: var(--text-3);
}

.disclaimer {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.disclaimer__head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 0.875rem;
}

.discover-foot {
  text-align: center;
  padding-bottom: 4px;
}
</style>
