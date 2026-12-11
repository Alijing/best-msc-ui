<script setup lang="ts">
import type { ApiResponse } from '~/types/api'
import type { DashboardMetric, DashboardOverviewData } from '~/types/dashboard'

//========================================响应式属性========================================
// 颜色样式映射，供统计卡片与快捷操作复用
const colorMap = {
  blue: {
    bg: 'bg-blue-500/10',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500',
  },
  green: {
    bg: 'bg-green-500/10',
    text: 'text-green-600 dark:text-green-400',
    border: 'border-green-500',
  },
  amber: {
    bg: 'bg-amber-500/10',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500',
  },
  red: {
    bg: 'bg-red-500/10',
    text: 'text-red-600 dark:text-red-400',
    border: 'border-red-500',
  },
  gray: {
    bg: 'bg-gray-500/10',
    text: 'text-gray-600 dark:text-gray-400',
    border: 'border-gray-500',
  },
} as const

// 统计卡片与快捷操作共用的颜色键
type ColorKey = keyof typeof colorMap

// 统计卡片展示结构
type StatCard = {
  key: string
  label: string
  value: string
  icon: string
  color: ColorKey
  trend: string
  trendUp: boolean | null
  available: boolean
  // 目标菜单路径；无可跳转页面时为空
  to: string | null
  // 当前用户菜单中是否存在该路径
  navigable: boolean
}

// 菜单节点（仅用于路径匹配）
type MenuPathNode = {
  path?: string
  children?: MenuPathNode[]
}

// 统计卡片 → 前端写死的菜单路由
const STAT_ROUTES: Record<string, string | null> = {
  performer: '/video/performer',
  video: '/video/taste',
  novel: '/book/novel',
  visit: null,
}

// 当前登录用户
const userStore = useUserStore()

// 拉取仪表盘概览统计
const {
  data: overviewRes,
  pending,
  error: overviewError,
} = await useFetch<ApiResponse<DashboardOverviewData>>('/api/dashboard/overview', {
  key: 'dashboard-overview',
})

// 快捷操作按钮列表
const quickActions: { label: string; icon: string; color: ColorKey }[] = [
  { label: '创建文章', icon: 'i-heroicons-plus', color: 'blue' },
  { label: '查看订单', icon: 'i-heroicons-shopping-bag', color: 'green' },
  { label: '数据分析', icon: 'i-heroicons-chart-pie', color: 'amber' },
  { label: '系统设置', icon: 'i-heroicons-cog-6-tooth', color: 'gray' },
]

//========================================计算属性========================================
// 四个统计卡片（演员 / 作品 / 小说 / 访问量）
const stats = computed<StatCard[]>(() => {
  const overview = overviewRes.value?.data

  return [
    toStatCard('performer', '演员数量', 'i-heroicons-user-group', 'blue', overview?.performer),
    toStatCard('video', '作品数量', 'i-heroicons-film', 'green', overview?.video),
    toStatCard('novel', '小说数量', 'i-heroicons-book-open', 'amber', overview?.novel),
    toStatCard('visit', '访问量', 'i-heroicons-chart-bar', 'red', overview?.visit),
  ]
})

//========================================工具方法========================================
// 格式化存量总数
function formatTotal(metric?: DashboardMetric): string {
  if (!metric?.available || metric.total == null) return '--'
  return metric.total.toLocaleString('zh-CN')
}

// 格式化周环比百分比
function formatTrend(metric?: DashboardMetric): string {
  if (!metric?.available) return '暂无'
  if (metric.wowPercent == null) return '--'
  const rounded = Math.round(metric.wowPercent * 10) / 10
  const sign = rounded > 0 ? '+' : ''
  return `${sign}${rounded}%`
}

// 周环比涨跌：true 涨 / false 跌 / null 持平或不可用
function resolveTrendUp(metric?: DashboardMetric): boolean | null {
  if (!metric?.available || metric.wowPercent == null) return null
  if (metric.wowPercent > 0) return true
  if (metric.wowPercent < 0) return false
  return null
}

// 递归判断用户菜单中是否包含目标路径
function hasMenuPath(nodes: MenuPathNode[] | undefined, target: string): boolean {
  if (!nodes?.length) return false

  for (const node of nodes) {
    if (node.path === target) return true
    if (node.children?.length && hasMenuPath(node.children, target)) return true
  }

  return false
}

// 将后端指标映射为卡片展示数据
function toStatCard(
  key: string,
  label: string,
  icon: string,
  color: ColorKey,
  metric?: DashboardMetric,
): StatCard {
  const to = STAT_ROUTES[key] ?? null

  return {
    key,
    label,
    icon,
    color,
    value: formatTotal(metric),
    trend: formatTrend(metric),
    trendUp: resolveTrendUp(metric),
    available: Boolean(metric?.available),
    to,
    navigable: Boolean(to && hasMenuPath(userStore.menus as MenuPathNode[], to)),
  }
}

// 点击统计卡片跳转对应菜单页
function onStatClick(stat: StatCard) {
  if (!stat.navigable || !stat.to) return
  void navigateTo(stat.to)
}

//========================================生命周期========================================
watch(overviewError, (err) => {
  if (!err) return
  const toast = useToast()
  toast.add({
    title: '概览统计加载失败',
    description: err.message || '请稍后重试',
    color: 'error',
    icon: 'i-heroicons-exclamation-circle',
  })
})
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col gap-2">
      <h1 class="text-3xl font-bold text-gray-900 dark:text-white">欢迎回来</h1>
      <p class="text-gray-500 dark:text-gray-400">这是您的业务概览</p>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
      <UCard
        v-for="(stat, index) in stats"
        :key="stat.key"
        class="relative overflow-hidden transition-all duration-200 group"
        :class="stat.navigable
          ? 'cursor-pointer hover:scale-[1.02] hover:shadow-lg'
          : 'cursor-default opacity-90'"
        :style="{ animationDelay: `${index * 50}ms` }"
        :role="stat.navigable ? 'link' : undefined"
        :tabindex="stat.navigable ? 0 : undefined"
        @click="onStatClick(stat)"
        @keydown.enter="onStatClick(stat)"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="flex-1 min-w-0">
            <p
              class="text-sm font-medium text-gray-500 dark:text-gray-400 truncate"
            >
              {{ stat.label }}
            </p>
            <p
              class="mt-2 text-3xl font-bold text-gray-900 dark:text-white tabular-nums"
            >
              <span
                v-if="pending"
                class="inline-block h-8 w-20 animate-pulse rounded bg-gray-200 dark:bg-gray-700"
              />
              <template v-else>{{ stat.value }}</template>
            </p>
            <div class="mt-2 flex items-center gap-1">
              <template v-if="!pending && stat.available && stat.trendUp !== null">
                <UIcon
                  :name="stat.trendUp ? 'i-heroicons-arrow-trending-up' : 'i-heroicons-arrow-trending-down'"
                  :class="[
                    'w-4 h-4',
                    stat.trendUp ? 'text-green-500' : 'text-red-500',
                  ]"
                />
                <span
                  :class="[
                    'text-sm font-medium',
                    stat.trendUp
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-red-600 dark:text-red-400',
                  ]"
                >
                  {{ stat.trend }}
                </span>
                <span class="text-sm text-gray-400">较上周</span>
              </template>
              <template v-else-if="!pending">
                <span class="text-sm text-gray-400">
                  {{ stat.available ? `${stat.trend} 较上周` : '暂无数据' }}
                </span>
              </template>
            </div>
          </div>
          <div
            :class="[
              'shrink-0 w-12 h-12 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110',
              colorMap[stat.color].bg,
              colorMap[stat.color].text,
            ]"
          >
            <UIcon :name="stat.icon" class="w-6 h-6" />
          </div>
        </div>
        <div
          :class="[
            'absolute bottom-0 left-0 right-0 h-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200',
            colorMap[stat.color].border,
          ]"
        />
      </UCard>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
              近期活动
            </h2>
            <UButton variant="ghost" size="sm" class="cursor-pointer">
              查看全部
              <UIcon name="i-heroicons-arrow-right" class="w-4 h-4 ml-1" />
            </UButton>
          </div>
        </template>
        <div class="space-y-4">
          <div
            v-for="i in 4"
            :key="i"
            class="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors duration-150 cursor-pointer"
          >
            <div
              class="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center"
            >
              <UIcon
                name="i-heroicons-user-plus"
                class="w-5 h-5 text-blue-600 dark:text-blue-400"
              />
            </div>
            <div class="flex-1 min-w-0">
              <p
                class="text-sm font-medium text-gray-900 dark:text-white truncate"
              >
                新用户注册
              </p>
              <p class="text-xs text-gray-500 dark:text-gray-400">2 分钟前</p>
            </div>
            <UIcon
              name="i-heroicons-chevron-right"
              class="w-4 h-4 text-gray-400"
            />
          </div>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
              快速操作
            </h2>
          </div>
        </template>
        <div class="grid grid-cols-2 gap-3">
          <UButton
            v-for="action in quickActions"
            :key="action.label"
            variant="outline"
            class="justify-start h-auto py-3 cursor-pointer transition-all duration-150 hover:scale-[1.02]"
          >
            <template #leading>
              <div
                :class="[
                  'w-8 h-8 rounded-lg flex items-center justify-center',
                  colorMap[action.color].bg,
                ]"
              >
                <UIcon :name="action.icon" class="w-4 h-4" />
              </div>
            </template>
            {{ action.label }}
          </UButton>
        </div>
      </UCard>
    </div>
  </div>
</template>
