<script setup lang="ts">
import type { OperLog } from '~/stores/types/oper-log'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  // 当前查看的日志 Id
  logId?: string | number | null
}>()

const store = useOperLogStore()

//========================================响应式属性========================================
// 详情加载中
const loading = ref(false)

// 详情数据
const detail = ref<OperLog | null>(null)

// 业务类型文案
const BUSINESS_TYPE_LABEL: Record<number, string> = {
  0: '其它',
  1: '新增',
  2: '修改',
  3: '删除',
  4: '查询',
  5: '导出',
  6: '导入'
}

//========================================工具方法========================================
/** 格式化操作时间 */
function formatDateTime(value?: string | null) {
  if (!value) return '-'
  return String(value).replace('T', ' ').replace(/\.\d+$/, '')
}

/** 业务类型标签 */
function businessTypeLabel(type?: number | null) {
  if (type === undefined || type === null) return '-'
  return BUSINESS_TYPE_LABEL[type] ?? String(type)
}

/** 状态标签 */
function statusLabel(status?: number | null) {
  if (status === 0) return '成功'
  if (status === 1) return '失败'
  return '-'
}

/** 空值占位 */
function displayText(value?: string | number | null) {
  if (value === undefined || value === null || value === '') return '-'
  return String(value)
}

/** 打开时拉取详情 */
async function loadDetail() {
  if (!props.logId) {
    detail.value = null
    return
  }
  loading.value = true
  try {
    detail.value = await store.fetchById(props.logId)
  } catch (error) {
    console.error('[OperLogDetailDialog] 加载详情失败:', error)
    detail.value = null
  } finally {
    loading.value = false
  }
}

//========================================生命周期========================================
watch(open, (visible) => {
  if (visible) {
    void loadDetail()
  } else {
    detail.value = null
  }
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="操作日志详情"
    :ui="{
      content: 'w-full max-w-3xl',
      body: 'max-h-[70vh] overflow-y-auto',
      footer: 'justify-end'
    }"
  >
    <template #body>
      <div
        v-if="loading"
        class="flex items-center justify-center py-16 text-sm text-gray-500"
      >
        <UIcon
          name="i-heroicons-arrow-path-20-solid"
          class="mr-2 animate-spin"
        />
        加载中…
      </div>

      <div
        v-else-if="!detail"
        class="py-12 text-center text-sm text-gray-500"
      >
        未找到日志详情
      </div>

      <dl
        v-else
        class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2"
      >
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">模块</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.module) }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">操作标题</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.title) }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">业务类型</dt>
          <dd class="mt-1">
            <UBadge
              color="primary"
              variant="soft"
            >
              {{ businessTypeLabel(detail.businessType) }}
            </UBadge>
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">状态</dt>
          <dd class="mt-1">
            <UBadge
              :color="detail.status === 0 ? 'success' : 'error'"
              variant="soft"
            >
              {{ statusLabel(detail.status) }}
            </UBadge>
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">操作人</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.operName) }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">操作 IP</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.operIp) }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">请求方式</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.requestMethod) }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">耗时</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ detail.costTime != null ? `${detail.costTime} ms` : '-' }}
          </dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs text-gray-500 dark:text-gray-400">请求 URL</dt>
          <dd class="mt-1 break-all text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.operUrl) }}
          </dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs text-gray-500 dark:text-gray-400">方法</dt>
          <dd class="mt-1 break-all text-sm text-gray-900 dark:text-white">
            {{ displayText(detail.method) }}
          </dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs text-gray-500 dark:text-gray-400">操作时间</dt>
          <dd class="mt-1 text-sm text-gray-900 dark:text-white">
            {{ formatDateTime(detail.operTime) }}
          </dd>
        </div>
        <div
          v-if="detail.errorMsg"
          class="sm:col-span-2"
        >
          <dt class="text-xs text-gray-500 dark:text-gray-400">错误信息</dt>
          <dd class="mt-1 whitespace-pre-wrap break-all rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {{ detail.errorMsg }}
          </dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs text-gray-500 dark:text-gray-400">请求参数</dt>
          <dd class="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-gray-50 p-3 font-mono text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-200">
            {{ displayText(detail.requestParam) }}
          </dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs text-gray-500 dark:text-gray-400">返回结果</dt>
          <dd class="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-gray-50 p-3 font-mono text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-200">
            {{ displayText(detail.jsonResult) }}
          </dd>
        </div>
      </dl>
    </template>

    <template #footer>
      <UButton
        color="neutral"
        variant="outline"
        @click="open = false"
      >
        关闭
      </UButton>
    </template>
  </UModal>
</template>
