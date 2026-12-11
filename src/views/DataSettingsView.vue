<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import { useCycleStore } from '@/stores/useCycleStore'
import { useUiStore } from '@/stores/useUiStore'
import { downloadBackup, downloadLogsCsv, parseBackup } from '@/data/backup'
import type { SanitizedVault } from '@/domain/validation'
import { formatTimestamp } from '@/lib/date'
import { requestPersistentStorage, storageEstimate } from '@/lib/pwa'

const store = useCycleStore()
const ui = useUiStore()
const router = useRouter()

const fileInput = ref<HTMLInputElement | null>(null)
const restoreOpen = ref(false)
const restoring = ref(false)
const pendingRestore = ref<SanitizedVault | null>(null)
const restoreMeta = ref<{ exportedAt: string | null; cycles: number; logs: number } | null>(null)

const usage = ref<{ usage: number; quota: number } | null>(null)
const persisted = ref(false)
const persisting = ref(false)

const deleteOpen = ref(false)
const deleteAck = ref(false)
const deleting = ref(false)

const backupLabel = computed(() =>
  store.settings.lastBackupAt ? formatTimestamp(store.settings.lastBackupAt) : '还没有备份过',
)

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

const storageSummary = computed(() => {
  if (!usage.value) return '浏览器没有提供存储用量'
  return `已用 ${formatBytes(usage.value.usage)} / 可用约 ${formatBytes(usage.value.quota)}`
})

onMounted(async () => {
  usage.value = await storageEstimate()
  try {
    persisted.value = Boolean(await navigator.storage?.persisted?.())
  } catch {
    persisted.value = false
  }
})

function exportBackupFile(): void {
  try {
    const filename = downloadBackup({
      settings: store.settings,
      cycles: store.cycles,
      logs: store.logList,
    })
    void store.markBackupDone()
    ui.toast(`已导出 ${filename}，请妥善保管`, 'success', 3800)
  } catch {
    ui.toast('导出失败，请稍后再试', 'error')
  }
}

function triggerImport(): void {
  fileInput.value?.click()
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > 8 * 1024 * 1024) {
    ui.toast('文件太大了，可能不是月月的备份', 'error')
    return
  }
  try {
    const text = await file.text()
    const result = parseBackup(text)
    if (!result.ok) {
      ui.toast(result.error, 'error', 4200)
      return
    }
    pendingRestore.value = result.data
    restoreMeta.value = {
      exportedAt: result.exportedAt,
      cycles: result.data.cycles.length,
      logs: result.data.logs.length,
    }
    restoreOpen.value = true
  } catch {
    ui.toast('文件读取失败，请重试', 'error')
  }
}

async function confirmRestore(): Promise<void> {
  if (!pendingRestore.value || restoring.value) return
  restoring.value = true
  try {
    await store.replaceAll(pendingRestore.value)
    if (!store.settings.onboarded) {
      await store.persistSettings({ onboarded: true, consentedAt: new Date().toISOString() })
    }
    restoreOpen.value = false
    pendingRestore.value = null
    ui.toast('备份已恢复，数据都回来了', 'success', 3200)
    usage.value = await storageEstimate()
  } catch {
    ui.toast('恢复失败，现有数据没有被改动', 'error')
  } finally {
    restoring.value = false
  }
}

function exportCsv(): void {
  if (!store.logList.length) {
    ui.toast('还没有可导出的每日记录')
    return
  }
  const filename = downloadLogsCsv(store.logList)
  ui.toast(`已导出 ${filename}`, 'success', 3200)
}

async function persistNow(): Promise<void> {
  if (persisting.value) return
  persisting.value = true
  try {
    const ok = await requestPersistentStorage()
    persisted.value = ok
    ui.toast(
      ok ? '已开启持久化存储，数据更不容易被清理' : '浏览器暂时没有授予，建议定期导出备份',
      ok ? 'success' : 'default',
      3600,
    )
  } finally {
    persisting.value = false
  }
}

function openDelete(): void {
  deleteAck.value = false
  deleteOpen.value = true
}

async function confirmDelete(): Promise<void> {
  if (!deleteAck.value || deleting.value) return
  deleting.value = true
  try {
    await store.wipeAll()
    deleteOpen.value = false
    ui.toast('已删除全部数据')
    await router.replace('/welcome')
  } catch {
    ui.toast('删除失败，请稍后再试', 'error')
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="page data-page">
    <PageHeader title="备份与数据" eyebrow="本地优先" fallback="/me" />

    <section class="card vault">
      <div class="vault__head">
        <span class="vault__icon"><AppIcon name="lock" :size="20" /></span>
        <div class="grow">
          <strong>AES-256 加密，只在这台设备</strong>
          <p class="tiny">记录写入 IndexedDB 前会加密，密钥由本机生成且不可导出。</p>
        </div>
      </div>
      <div class="vault__stats">
        <div>
          <span class="tiny">周期</span>
          <strong class="num">{{ store.cycles.length }}</strong>
        </div>
        <div>
          <span class="tiny">记录天数</span>
          <strong class="num">{{ store.logList.length }}</strong>
        </div>
        <div>
          <span class="tiny">最近备份</span>
          <strong class="vault__backup">{{ store.settings.lastBackupAt ? backupLabel.slice(0, 10) : '未备份' }}</strong>
        </div>
      </div>
      <p class="tiny vault__usage">{{ storageSummary }}</p>
      <button class="btn btn--sm btn--ghost" type="button" :disabled="persisting" @click="persistNow">
        <AppIcon name="shield" :size="15" />
        {{ persisted ? '已开启持久化存储' : '申请持久化存储' }}
      </button>
      <p class="tiny">
        持久化能降低浏览器自动清理数据的概率，但仍然建议定期导出备份。
      </p>
    </section>

    <section class="group">
      <p class="section-label">本地备份</p>
      <div class="list-card">
        <button class="list-row" type="button" @click="exportBackupFile">
          <span class="row-label">导出备份文件<span class="tiny">包含全部周期、记录与设置（JSON）</span></span>
          <span class="list-row__value">.json<AppIcon name="download" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="triggerImport">
          <span class="row-label">从备份恢复<span class="tiny">会覆盖当前全部数据</span></span>
          <span class="list-row__value">.json<AppIcon name="upload" :size="14" /></span>
        </button>
      </div>
      <input
        ref="fileInput"
        class="sr-only"
        type="file"
        accept=".json,application/json"
        aria-label="选择备份文件"
        @change="onFileChange"
      />
      <p class="pill-note">
        <AppIcon name="alert" :size="16" />
        <span>备份文件是明文 JSON，方便换设备或长期保存，请放在只有你能访问的位置。</span>
      </p>
    </section>

    <section class="group">
      <p class="section-label">导出</p>
      <div class="list-card">
        <button class="list-row" type="button" @click="router.push('/report')">
          <span class="row-label">健康报告<span class="tiny">打印或另存为 PDF，就医时出示</span></span>
          <span class="list-row__value"><AppIcon name="chevron-right" :size="14" /></span>
        </button>
        <button class="list-row" type="button" @click="exportCsv">
          <span class="row-label">每日记录 CSV<span class="tiny">可以用 Excel 打开</span></span>
          <span class="list-row__value">.csv<AppIcon name="download" :size="14" /></span>
        </button>
      </div>
    </section>

    <section class="group">
      <p class="section-label">危险操作</p>
      <div class="list-card">
        <button class="list-row list-row__danger" type="button" @click="openDelete">
          <span class="row-label">删除全部数据<span class="tiny">周期、记录与设置都会清除</span></span>
          <span class="list-row__value"><AppIcon name="trash" :size="15" /></span>
        </button>
      </div>
    </section>

    <p class="tiny data-foot">
      备份文件不会自动上传。换手机、换浏览器或清理浏览器数据前，记得先导出备份。
    </p>

    <BottomSheet
      v-model:open="restoreOpen"
      title="恢复这份备份？"
      subtitle="恢复后，当前设备上的数据会被完全替换。"
    >
      <div v-if="restoreMeta" class="restore">
        <div class="restore__row">
          <span>备份时间</span>
          <strong>{{ restoreMeta.exportedAt ? formatTimestamp(restoreMeta.exportedAt) : '未标注' }}</strong>
        </div>
        <div class="restore__row">
          <span>包含周期</span>
          <strong>{{ restoreMeta.cycles }} 个</strong>
        </div>
        <div class="restore__row">
          <span>包含记录</span>
          <strong>{{ restoreMeta.logs }} 天</strong>
        </div>
        <p class="pill-note pill-note--milk">
          <AppIcon name="alert" :size="16" />
          <span>如果当前设备上也有数据，建议先导出当前备份，再执行恢复。</span>
        </p>
      </div>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="restoreOpen = false">取消</button>
        <button class="btn" type="button" :disabled="restoring" @click="confirmRestore">
          {{ restoring ? '恢复中…' : '确认恢复' }}
        </button>
      </template>
    </BottomSheet>

    <BottomSheet
      v-model:open="deleteOpen"
      title="删除全部数据？"
      subtitle="周期、记录和设置都会被删除，且无法恢复。"
    >
      <label class="ack">
        <input v-model="deleteAck" type="checkbox" />
        <span>我明白删除后无法恢复，也没有留备份</span>
      </label>
      <template #footer>
        <button class="btn btn--ghost" type="button" @click="deleteOpen = false">取消</button>
        <button class="btn btn--danger" type="button" :disabled="!deleteAck || deleting" @click="confirmDelete">
          确认删除全部
        </button>
      </template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.data-page {
  gap: 16px;
}

.vault {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vault__head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.vault__icon {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: var(--rose-soft);
  color: var(--rose-deep);
}

.vault__head strong {
  display: block;
  font-size: 0.9375rem;
  margin-bottom: 2px;
}

.vault__stats {
  display: flex;
  gap: 8px;
}

.vault__stats > div {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--bg-soft);
}

.vault__stats strong {
  font-size: 1rem;
}

.vault__backup {
  font-size: 0.8125rem !important;
  line-height: 1.7;
}

.vault__usage {
  margin-top: -4px;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.row-label {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.list-row__danger {
  color: var(--danger);
}

.restore {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.restore__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--bg-soft);
  font-size: 0.8125rem;
  color: var(--text-2);
}

.restore__row strong {
  color: var(--text);
}

.ack {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--bg-soft);
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--text-2);
}

.ack input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  flex: none;
  accent-color: var(--rose-strong);
}

.data-foot {
  text-align: center;
  padding: 4px 8px;
}
</style>
