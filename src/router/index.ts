import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useCycleStore } from '@/stores/useCycleStore'

const routes: RouteRecordRaw[] = [
  {
    path: '/welcome',
    name: 'welcome',
    component: () => import('@/views/OnboardingView.vue'),
    meta: { hideTabs: true, title: '开始使用' },
  },
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '首页' },
  },
  {
    path: '/calendar',
    name: 'calendar',
    component: () => import('@/views/CalendarView.vue'),
    meta: { title: '日历' },
  },
  {
    path: '/record/:date?',
    name: 'record',
    component: () => import('@/views/RecordView.vue'),
    meta: { title: '记录' },
  },
  {
    path: '/stats',
    name: 'stats',
    component: () => import('@/views/StatsView.vue'),
    meta: { title: '统计' },
  },
  {
    path: '/me',
    name: 'me',
    component: () => import('@/views/MeView.vue'),
    meta: { title: '我的' },
  },
  {
    path: '/discover',
    name: 'discover',
    component: () => import('@/views/DiscoverView.vue'),
    meta: { hideTabs: true, title: '了解身体' },
  },
  {
    path: '/discover/:id',
    name: 'article',
    component: () => import('@/views/ArticleView.vue'),
    meta: { hideTabs: true, title: '文章' },
  },
  {
    path: '/report',
    name: 'report',
    component: () => import('@/views/ReportView.vue'),
    meta: { hideTabs: true, title: '健康报告' },
  },
  {
    path: '/settings/data',
    name: 'data',
    component: () => import('@/views/DataSettingsView.vue'),
    meta: { hideTabs: true, title: '备份与数据' },
  },
  {
    path: '/privacy',
    name: 'privacy',
    component: () => import('@/views/PrivacyView.vue'),
    meta: { hideTabs: true, title: '隐私与数据' },
  },
  {
    path: '/feedback',
    name: 'feedback',
    component: () => import('@/views/FeedbackView.vue'),
    meta: { hideTabs: true, title: '问题反馈' },
  },
  {
    path: '/about',
    name: 'about',
    component: () => import('@/views/AboutView.vue'),
    meta: { hideTabs: true, title: '关于月月' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

let demoSeeded = false

router.beforeEach(async (to) => {
  const store = useCycleStore()
  await store.init()

  // 开发预览：?seed=demo 载入演示数据
  if (import.meta.env.DEV && to.query.seed === 'demo') {
    const query = { ...to.query }
    delete query.seed
    if (!demoSeeded) {
      demoSeeded = true
      await store.seedDemo()
    }
    return { path: to.path, query, replace: true }
  }

  if (!store.settings.onboarded) {
    if (to.name !== 'welcome') {
      return { name: 'welcome', query: { redirect: to.fullPath } }
    }
    return true
  }

  if (to.name === 'welcome') return { name: 'home' }
  return true
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = title ? `${title} · Lunae 月月` : 'Lunae 月月 · 生理期记录'
})

export default router
