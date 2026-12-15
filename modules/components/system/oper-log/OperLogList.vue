<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import { DateFormatter, getLocalTimeZone } from '@internationalized/date'
import type { DateValue } from '@internationalized/date'
import type { TableColumn } from '@nuxt/ui'
import type { RowSelectionState } from '@tanstack/vue-table'
import type { OperLog } from '~/stores/types/oper-log'
import ConfirmDialog from '~/components/ConfirmDialog.vue'
import OperLogDetailDialog from './OperLogDetailDialog.vue'

const operLogStore = useOperLogStore()
const { hasPerm } = usePermission()
const overlay = useOverlay()
const toast = useToast()

//========================================权限========================================
// 查询权限码
const permQuery = buildPermCode(PERM_KEY.OPER_LOG, 'query')

// 删除权限码
const permDelete = buildPermCode(PERM_KEY.OPER_LOG, 'delete')

//========================================常量========================================
// 业务类型选项
const businessTypeItems = [
  { label: '全部', value: undefined },
  { label: '其它', value: 0 },
  { label: '新增', value: 1 },
  { label: '修改', value: 2 },
  { label: '删除', value: 3 },
  { label: '查询', value: 4 },
  { label: '导出', value: 5 },
  { label: '导入', value: 6 }
]

// 状态选项
const statusItems = [
  { label: '全部', value: undefined },
  { label: '成功', value: 0 },
  { label: '失败', value: 1 }
]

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

// 日期展示格式化器
const df = new DateFormatter('zh-CN', { dateStyle: 'medium' })

//========================================响应式属性========================================
// 筛选表单
const queryForm = ref({
  module: '',
  title: '',
  businessType: undefined as number | undefined,
  operName: '',
  status: undefined as number | undefined,
  operIp: ''
})

// 操作时间范围
const dateRange = shallowRef<{
  start: DateValue | undefined
  end: DateValue | undefined
}>({
  start: undefined,
  end: undefined
})

// 行选中状态
const rowSelection = ref<RowSelectionState>({})

// 详情弹窗开关
const detailOpen = ref(false)

// 当前详情日志 Id
const currentLogId = ref<string | number | null>(null)

// 已选 Id 列表
const selectedIds = computed(() =>
  Object.entries(rowSelection.value)
    .filter(([, selected]) => selected)
    .map(([id]) => id)
)

// 统计卡片数据
const statCards = computed(() => {
  const stats = operLogStore.stats
  return [
    {
      key: 'total',
      label: '总记录',
      value: stats?.total ?? 0,
      icon: 'i-heroicons-document-text',
      color: 'blue' as const
    },
    {
      key: 'success',
      label: '成功',
      value: stats?.successCount ?? 0,
      icon: 'i-heroicons-check-circle',
      color: 'green' as const
    },
    {
      key: 'fail',
      label: '失败',
      value: stats?.failCount ?? 0,
      icon: 'i-heroicons-x-circle',
      color: 'red' as const
    },
    {
      key: 'recentFail',
      label: '近24h失败',
      value: stats?.recentFailCount ?? 0,
      icon: 'i-heroicons-exclamation-triangle',
      color: 'amber' as const
    },
    {
      key: 'risk',
      label: '高危操作',
      value: stats?.riskCount ?? 0,
      icon: 'i-heroicons-shield-exclamation',
      color: 'red' as const
    },
    {
      key: 'avgCost',
      label: '平均耗时',
      value: stats?.avgCostTime ?? 0,
      suffix: 'ms',
      icon: 'i-heroicons-clock',
      color: 'gray' as const
    }
  ]
})

const UBadge = resolveComponent('UBadge')
const UButton = resolveComponent('UButton')
const UCheckbox = resolveComponent('UCheckbox')
const UIcon = resolveComponent('UIcon')
const UTooltip = resolveComponent('UTooltip')

// 表格列
const columns = computed<TableColumn<OperLog>[]>(() => [
  {
    id: 'select',
    header: ({ table }) =>
      h(UCheckbox, {
        modelValue:
          table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected()
            ? 'indeterminate'
            : table.getIsAllRowsSelected(),
        'aria-label': '全选当前页',
        'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
          table.toggleAllRowsSelected(value === true)
        }
      }),
    cell: ({ row }) =>
      h(UCheckbox, {
        modelValue: row.getIsSelected(),
        'aria-label': `选择日志 ${row.original.id}`,
        'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
          row.toggleSelected(value === true)
        }
      }),
    enableSorting: false
  },
  {
    accessorKey: 'module',
    header: '模块',
    cell: ({ row }) => row.original.module || '-'
  },
  {
    accessorKey: 'title',
    header: '操作标题',
    cell: ({ row }) => {
      const title = row.original.title?.trim() || ''
      if (!title) return '-'
      return h(UTooltip, { text: title }, () =>
        h('div', { class: 'max-w-[220px] truncate' }, title)
      )
    }
  },
  {
    accessorKey: 'businessType',
    header: '业务类型',
    cell: ({ row }) => {
      const type = row.original.businessType
      const label =
        type === undefined || type === null
          ? '-'
          : (BUSINESS_TYPE_LABEL[type] ?? String(type))
      return h(UBadge, { color: 'primary', variant: 'soft' }, () => label)
    }
  },
  {
    accessorKey: 'operName',
    header: '操作人',
    cell: ({ row }) => row.original.operName || '-'
  },
  {
    accessorKey: 'operIp',
    header: 'IP',
    cell: ({ row }) => row.original.operIp || '-'
  },
  {
    accessorKey: 'requestMethod',
    header: '方法',
    cell: ({ row }) => row.original.requestMethod || '-'
  },
  {
    accessorKey: 'status',
    header: '状态',
    cell: ({ row }) => {
      const status = row.original.status
      const success = status === 0
      return h(
        UBadge,
        { color: success ? 'success' : 'error', variant: 'soft' },
        () => (success ? '成功' : status === 1 ? '失败' : '-')
      )
    }
  },
  {
    accessorKey: 'costTime',
    header: '耗时',
    cell: ({ row }) =>
      row.original.costTime != null ? `${row.original.costTime} ms` : '-'
  },
  {
    accessorKey: 'operTime',
    header: '操作时间',
    cell: ({ row }) => formatDateTime(row.original.operTime)
  },
  {
    id: 'actions',
    header: '操作',
    enableSorting: false,
    meta: {
      class: {
        th: 'w-40 text-center',
        td: 'w-40 text-center'
      }
    },
    cell: ({ row }) => {
      const log = row.original
      const buttons = []
      if (hasPerm(permQuery)) {
        buttons.push(
          h(
            UButton,
            {
              variant: 'ghost',
              size: 'xs',
              color: 'primary',
              onClick: () => handleDetail(log)
            },
            () => [h(UIcon, { name: 'i-heroicons-eye-20-solid' }), ' 详情']
          )
        )
      }
      if (hasPerm(permDelete)) {
        buttons.push(
          h(
            UButton,
            {
              variant: 'ghost',
              size: 'xs',
              color: 'error',
              onClick: () => handleDelete(log)
            },
            () => [h(UIcon, { name: 'i-heroicons-trash-20-solid' }), ' 删除']
          )
        )
      }
      return h('div', { class: 'flex justify-center gap-1 flex-wrap' }, buttons)
    }
  }
])

//========================================工具方法========================================
/** 统计卡片液态玻璃色调 */
function statColorClass(color: 'blue' | 'green' | 'red' | 'amber' | 'gray') {
  const map = {
    blue: {
      tint: 'stat-glass--blue',
      text: 'text-blue-600 dark:text-blue-300'
    },
    green: {
      tint: 'stat-glass--green',
      text: 'text-green-600 dark:text-green-300'
    },
    red: {
      tint: 'stat-glass--red',
      text: 'text-red-600 dark:text-red-300'
    },
    amber: {
      tint: 'stat-glass--amber',
      text: 'text-amber-600 dark:text-amber-300'
    },
    gray: {
      tint: 'stat-glass--gray',
      text: 'text-gray-600 dark:text-gray-300'
    }
  }
  return map[color]
}

/** 格式化数字 */
function formatNumber(value: number) {
  return value.toLocaleString('zh-CN')
}

/** 格式化操作时间 */
function formatDateTime(value?: string | null) {
  if (!value) return '-'
  return String(value).replace('T', ' ').replace(/\.\d+$/, '')
}

/** CalendarDate → yyyy-MM-dd HH:mm:ss */
function toDateTimeParam(date: DateValue, endOfDay = false) {
  const y = String(date.year).padStart(4, '0')
  const m = String(date.month).padStart(2, '0')
  const d = String(date.day).padStart(2, '0')
  return endOfDay ? `${y}-${m}-${d} 23:59:59` : `${y}-${m}-${d} 00:00:00`
}

/** 行 Id */
function getRowId(row: OperLog) {
  return String(row.id)
}

/** 组装筛选参数并拉取列表 */
async function loadList() {
  rowSelection.value = {}
  const beginTime =
    dateRange.value.start && dateRange.value.end
      ? toDateTimeParam(dateRange.value.start, false)
      : undefined
  const endTime =
    dateRange.value.start && dateRange.value.end
      ? toDateTimeParam(dateRange.value.end, true)
      : undefined

  await operLogStore.fetchList({
    pageIndex: 1,
    module: queryForm.value.module.trim() || undefined,
    title: queryForm.value.title.trim() || undefined,
    businessType: queryForm.value.businessType,
    operName: queryForm.value.operName.trim() || undefined,
    status: queryForm.value.status,
    operIp: queryForm.value.operIp.trim() || undefined,
    beginTime,
    endTime
  })
}

/** 分页切换 */
function handlePageChange(pageIndex: number) {
  rowSelection.value = {}
  void operLogStore.fetchList({ pageIndex })
}

/** 每页条数切换 */
function handlePageSizeChange(size: number | string) {
  const pageSize = Number(size)
  if (!Number.isFinite(pageSize)) return
  rowSelection.value = {}
  void operLogStore.fetchList({ pageSize, pageIndex: 1 })
}

/** 重置筛选 */
function resetQuery() {
  queryForm.value = {
    module: '',
    title: '',
    businessType: undefined,
    operName: '',
    status: undefined,
    operIp: ''
  }
  dateRange.value = { start: undefined, end: undefined }
  operLogStore.resetQuery()
  void loadList()
}

/** 打开详情 */
function handleDetail(log: OperLog) {
  currentLogId.value = log.id
  detailOpen.value = true
}

/** 删除确认弹窗 */
async function confirmDelete(title: string, message: string) {
  const confirmDialog = overlay.create(ConfirmDialog, {
    destroyOnClose: true
  })
  return await confirmDialog.open({
    title,
    message,
    confirmText: '删除'
  })
}

/** 执行删除并刷新 */
async function removeLogs(ids: Array<string | number>, successTitle: string) {
  try {
    await operLogStore.deleteLogs(ids)
    rowSelection.value = {}
    toast.add({
      title: successTitle,
      color: 'success'
    })
    if (operLogStore.list.length === 0 && operLogStore.query.pageIndex > 1) {
      await operLogStore.fetchList({
        pageIndex: operLogStore.query.pageIndex - 1
      })
    }
  } catch (error: unknown) {
    toast.add({
      title: '删除失败',
      description: readApiError(error),
      color: 'error'
    })
  }
}

/** 单条删除 */
async function handleDelete(log: OperLog) {
  const confirmed = await confirmDelete(
    '删除操作日志',
    `确定要删除这条操作日志吗？此操作不可恢复。`
  )
  if (!confirmed) return
  await removeLogs([log.id], '删除成功')
}

/** 批量删除 */
async function handleBatchDelete() {
  const ids = selectedIds.value
  if (!ids.length) return
  const confirmed = await confirmDelete(
    '批量删除操作日志',
    `确定要删除选中的 ${ids.length} 条操作日志吗？此操作不可恢复。`
  )
  if (!confirmed) return
  await removeLogs(ids, '删除成功')
}

//========================================生命周期========================================
onMounted(() => {
  void operLogStore.fetchStats()
  void loadList()
})
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="stat-glass-row mb-4 flex shrink-0 gap-3 overflow-x-auto">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-glass min-w-[140px] flex-1"
        :class="statColorClass(card.color).tint"
      >
        <div class="stat-glass__shine" aria-hidden="true" />
        <div class="relative z-10 flex items-center justify-between gap-2 p-3">
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-medium text-gray-600/80 dark:text-gray-300/80">
              {{ card.label }}
            </p>
            <p class="mt-0.5 text-lg font-bold tabular-nums text-gray-900 dark:text-white">
              <span
                v-if="operLogStore.statsLoading && !operLogStore.stats"
                class="inline-block h-5 w-10 animate-pulse rounded bg-white/40 dark:bg-white/10"
              />
              <template v-else>
                {{ formatNumber(card.value) }}<span
                  v-if="card.suffix"
                  class="ml-0.5 text-xs font-normal text-gray-500 dark:text-gray-400"
                >{{ card.suffix }}</span>
              </template>
            </p>
          </div>
          <div class="stat-glass__icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
            <UIcon
              :name="card.icon"
              class="h-4 w-4"
              :class="statColorClass(card.color).text"
            />
          </div>
        </div>
      </div>
    </div>

    <UCard class="shrink-0">
      <div class="flex flex-wrap gap-3">
        <UFormField label="模块">
          <UInput
            v-model="queryForm.module"
            placeholder="模块名称"
            class="w-[160px]"
            @keyup.enter="loadList"
          />
        </UFormField>

        <UFormField label="操作标题">
          <UInput
            v-model="queryForm.title"
            placeholder="模糊搜索"
            class="w-[180px]"
            @keyup.enter="loadList"
          />
        </UFormField>

        <UFormField label="业务类型">
          <USelect
            v-model="queryForm.businessType"
            :items="businessTypeItems"
            placeholder="请选择"
            class="w-[130px]"
            @update:model-value="loadList"
          />
        </UFormField>

        <UFormField label="操作人">
          <UInput
            v-model="queryForm.operName"
            placeholder="账号"
            class="w-[140px]"
            @keyup.enter="loadList"
          />
        </UFormField>

        <UFormField label="状态">
          <USelect
            v-model="queryForm.status"
            :items="statusItems"
            placeholder="请选择"
            class="w-[120px]"
            @update:model-value="loadList"
          />
        </UFormField>

        <UFormField label="IP">
          <UInput
            v-model="queryForm.operIp"
            placeholder="操作 IP"
            class="w-[140px]"
            @keyup.enter="loadList"
          />
        </UFormField>

        <UFormField label="操作时间">
          <UPopover>
            <UButton
              color="neutral"
              variant="subtle"
              icon="i-lucide-calendar"
              class="w-[280px] justify-start"
            >
              {{
                dateRange.start && dateRange.end
                  ? `${df.format(dateRange.start.toDate(getLocalTimeZone()))} - ${df.format(dateRange.end.toDate(getLocalTimeZone()))}`
                  : '请选择日期范围'
              }}
            </UButton>
            <template #content>
              <UCalendar
                v-model="dateRange"
                class="p-2"
                locale="zh-CN"
                :number-of-months="2"
                range
                @update:model-value="loadList"
              />
            </template>
          </UPopover>
        </UFormField>

        <div class="flex items-end gap-2">
          <UButton
            v-if="hasPerm(permQuery)"
            color="primary"
            @click="loadList"
          >
            <UIcon
              name="i-heroicons-magnifying-glass-20-solid"
              class="mr-1"
            />
            查询
          </UButton>
          <UButton
            variant="outline"
            @click="resetQuery"
          >
            重置
          </UButton>
        </div>
      </div>
    </UCard>

    <UCard
      class="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden"
      :ui="{
        root: 'flex flex-col flex-1 min-h-0 overflow-hidden',
        body: 'flex flex-col flex-1 min-h-0 overflow-hidden'
      }"
    >
      <div class="mb-4 flex shrink-0 items-center justify-between gap-3">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
          操作日志
          <span class="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
            ({{ operLogStore.total }} 条记录)
          </span>
        </h2>
        <UButton
          v-if="hasPerm(permDelete)"
          color="error"
          variant="outline"
          :disabled="selectedIds.length === 0"
          @click="handleBatchDelete"
        >
          删除所选
          <span v-if="selectedIds.length">({{ selectedIds.length }})</span>
        </UButton>
      </div>

      <div class="min-h-0 flex-1 overflow-auto">
        <TableSkeleton
          v-if="operLogStore.loading && !operLogStore.list.length"
          :rows="Math.min(operLogStore.query.pageSize, 8)"
          :columns="columns.length"
        />
        <UTable
          v-else
          v-model:row-selection="rowSelection"
          :loading="operLogStore.loading"
          loading-animation="elastic"
          :columns="columns"
          :data="operLogStore.list"
          :get-row-id="getRowId"
          :enable-sorting="false"
          :sticky="listTableSticky"
          empty="暂无操作日志"
          :ui="{
            root: 'h-full overflow-auto',
            tr: 'odd:bg-gray-50/80 dark:odd:bg-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors'
          }"
        />
      </div>

      <div class="mt-4 flex shrink-0 flex-col items-center justify-between gap-3 sm:flex-row">
        <div class="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <span>每页显示</span>
          <USelect
            v-model="operLogStore.query.pageSize"
            :items="[10, 20, 50, 100]"
            variant="outline"
            size="sm"
            class="w-20"
            @update:model-value="handlePageSizeChange"
          />
          <span>条</span>
        </div>
        <UPagination
          v-model:page="operLogStore.query.pageIndex"
          :total="operLogStore.total"
          :items-per-page="operLogStore.query.pageSize"
          color="success"
          variant="outline"
          @update:page="handlePageChange"
        />
      </div>
    </UCard>

    <OperLogDetailDialog
      v-model:open="detailOpen"
      :log-id="currentLogId"
    />
  </div>
</template>

<style scoped>
/* 液态玻璃统计卡 */
.stat-glass-row {
  position: relative;
  padding: 2px;
}

.stat-glass {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  isolation: isolate;
  background: linear-gradient(
    165deg,
    rgb(255 255 255 / 0.55) 0%,
    rgb(255 255 255 / 0.22) 100%
  );
  backdrop-filter: blur(18px) saturate(1.45);
  -webkit-backdrop-filter: blur(18px) saturate(1.45);
  border: 1px solid rgb(255 255 255 / 0.55);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.7),
    inset 0 -1px 0 rgb(255 255 255 / 0.12),
    0 0 0 0.5px rgb(255 255 255 / 0.25),
    0 8px 24px rgb(15 23 42 / 0.06);
  transition:
    transform 180ms ease,
    box-shadow 180ms ease,
    border-color 180ms ease;
}

.stat-glass:hover {
  transform: translateY(-1px);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.8),
    inset 0 -1px 0 rgb(255 255 255 / 0.14),
    0 0 0 0.5px rgb(255 255 255 / 0.35),
    0 12px 28px rgb(15 23 42 / 0.1);
}

.stat-glass__shine {
  pointer-events: none;
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    125deg,
    rgb(255 255 255 / 0.55) 0%,
    rgb(255 255 255 / 0.08) 38%,
    transparent 55%
  );
  opacity: 0.9;
}

.stat-glass__icon {
  background: rgb(255 255 255 / 0.45);
  border: 1px solid rgb(255 255 255 / 0.55);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.7);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.stat-glass--blue {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #3b82f6 18%, transparent) 0%,
    color-mix(in oklab, #3b82f6 6%, rgb(255 255 255 / 0.35)) 100%
  );
  border-color: color-mix(in oklab, #3b82f6 28%, white 60%);
}

.stat-glass--green {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #22c55e 18%, transparent) 0%,
    color-mix(in oklab, #22c55e 6%, rgb(255 255 255 / 0.35)) 100%
  );
  border-color: color-mix(in oklab, #22c55e 28%, white 60%);
}

.stat-glass--red {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #ef4444 18%, transparent) 0%,
    color-mix(in oklab, #ef4444 6%, rgb(255 255 255 / 0.35)) 100%
  );
  border-color: color-mix(in oklab, #ef4444 28%, white 60%);
}

.stat-glass--amber {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #f59e0b 18%, transparent) 0%,
    color-mix(in oklab, #f59e0b 6%, rgb(255 255 255 / 0.35)) 100%
  );
  border-color: color-mix(in oklab, #f59e0b 28%, white 60%);
}

.stat-glass--gray {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #64748b 14%, transparent) 0%,
    color-mix(in oklab, #64748b 5%, rgb(255 255 255 / 0.35)) 100%
  );
  border-color: color-mix(in oklab, #94a3b8 30%, white 55%);
}

:global(html.dark) .stat-glass {
  background: linear-gradient(
    165deg,
    rgb(255 255 255 / 0.1) 0%,
    rgb(255 255 255 / 0.04) 100%
  );
  border-color: rgb(255 255 255 / 0.14);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.18),
    inset 0 -1px 0 rgb(0 0 0 / 0.2),
    0 8px 24px rgb(0 0 0 / 0.28);
}

:global(html.dark) .stat-glass__shine {
  background: linear-gradient(
    125deg,
    rgb(255 255 255 / 0.22) 0%,
    rgb(255 255 255 / 0.04) 40%,
    transparent 58%
  );
}

:global(html.dark) .stat-glass__icon {
  background: rgb(255 255 255 / 0.08);
  border-color: rgb(255 255 255 / 0.12);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.16);
}

:global(html.dark) .stat-glass--blue {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #60a5fa 22%, transparent) 0%,
    color-mix(in oklab, #60a5fa 8%, transparent) 100%
  );
  border-color: color-mix(in oklab, #60a5fa 35%, transparent);
}

:global(html.dark) .stat-glass--green {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #4ade80 22%, transparent) 0%,
    color-mix(in oklab, #4ade80 8%, transparent) 100%
  );
  border-color: color-mix(in oklab, #4ade80 35%, transparent);
}

:global(html.dark) .stat-glass--red {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #f87171 22%, transparent) 0%,
    color-mix(in oklab, #f87171 8%, transparent) 100%
  );
  border-color: color-mix(in oklab, #f87171 35%, transparent);
}

:global(html.dark) .stat-glass--amber {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #fbbf24 22%, transparent) 0%,
    color-mix(in oklab, #fbbf24 8%, transparent) 100%
  );
  border-color: color-mix(in oklab, #fbbf24 35%, transparent);
}

:global(html.dark) .stat-glass--gray {
  background: linear-gradient(
    165deg,
    color-mix(in oklab, #94a3b8 18%, transparent) 0%,
    color-mix(in oklab, #94a3b8 6%, transparent) 100%
  );
  border-color: color-mix(in oklab, #94a3b8 28%, transparent);
}
</style>
