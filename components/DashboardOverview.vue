<script setup lang="ts">
import type { ApiResponse } from '~/types/api'
import type { DashboardMetric, DashboardOverviewData } from '~/types/dashboard'

//========================================响应式属性========================================
// 颜色样式映射，供统计卡片与快捷操作复用
const colorMap = {
  blue: {
    text: 'text-sky-600 dark:text-sky-400',
    softBg: 'bg-sky-500/12 dark:bg-sky-400/15',
    softRing: 'ring-sky-500/20 dark:ring-sky-400/25',
    bar: 'bg-sky-500',
  },
  green: {
    text: 'text-emerald-600 dark:text-emerald-400',
    softBg: 'bg-emerald-500/12 dark:bg-emerald-400/15',
    softRing: 'ring-emerald-500/20 dark:ring-emerald-400/25',
    bar: 'bg-emerald-500',
  },
  amber: {
    text: 'text-amber-600 dark:text-amber-400',
    softBg: 'bg-amber-500/12 dark:bg-amber-400/15',
    softRing: 'ring-amber-500/20 dark:ring-amber-400/25',
    bar: 'bg-amber-500',
  },
  red: {
    text: 'text-rose-600 dark:text-rose-400',
    softBg: 'bg-rose-500/12 dark:bg-rose-400/15',
    softRing: 'ring-rose-500/20 dark:ring-rose-400/25',
    bar: 'bg-rose-500',
  },
  gray: {
    text: 'text-slate-600 dark:text-slate-300',
    softBg: 'bg-slate-500/12 dark:bg-slate-400/15',
    softRing: 'ring-slate-500/20 dark:ring-slate-400/25',
    bar: 'bg-slate-400',
  },
} as const

// 统计卡片与快捷操作共用的颜色键
type ColorKey = keyof typeof colorMap

// 统计卡片展示结构
type StatCard = {
  key: string
  label: string
  value: string
  // 本周新增文案；无数据时为空
  weekNewLabel: string | null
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

// 近期活动展示项
type ActivityItem = {
  id: number
  title: string
  time: string
  icon: string
  color: ColorKey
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
const quickActions: {
  label: string
  desc: string
  icon: string
  color: ColorKey
}[] = [
  { label: '演员管理', desc: '维护演员档案', icon: 'i-heroicons-user-group', color: 'blue' },
  { label: '作品管理', desc: '浏览与编辑作品', icon: 'i-heroicons-film', color: 'green' },
  { label: '小说书库', desc: '管理小说内容', icon: 'i-heroicons-book-open', color: 'amber' },
  { label: '系统设置', desc: '偏好与账号', icon: 'i-heroicons-cog-6-tooth', color: 'gray' },
]

// 近期活动占位数据（后续可接真实接口）
const activities: ActivityItem[] = [
  { id: 1, title: '新演员资料已入库', time: '2 分钟前', icon: 'i-heroicons-user-plus', color: 'blue' },
  { id: 2, title: '作品元数据已更新', time: '18 分钟前', icon: 'i-heroicons-film', color: 'green' },
  { id: 3, title: '小说章节同步完成', time: '1 小时前', icon: 'i-heroicons-book-open', color: 'amber' },
  { id: 4, title: '系统完成定时备份', time: '今天 09:12', icon: 'i-heroicons-shield-check', color: 'gray' },
]

//========================================计算属性========================================
// 展示用昵称
const displayName = computed(
  () => userStore.user?.nickname || userStore.user?.username || '用户',
)

// 按时段生成问候语
const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 12) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

// 今日日期文案
const todayLabel = computed(() => {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date())
})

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

// 格式化本周新增
function formatWeekNew(metric?: DashboardMetric): string | null {
  if (!metric?.available || metric.weekNew == null) return null
  const value = metric.weekNew.toLocaleString('zh-CN')
  return `本周 +${value}`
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
    weekNewLabel: formatWeekNew(metric),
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

// 快捷操作跳转（与统计卡路由对齐；设置进个人偏好页）
function onQuickAction(label: string) {
  const routeMap: Record<string, string> = {
    演员管理: '/video/performer',
    作品管理: '/video/taste',
    小说书库: '/book/novel',
    系统设置: '/settings',
  }
  const to = routeMap[label]
  if (!to) return
  if (to !== '/settings' && !hasMenuPath(userStore.menus as MenuPathNode[], to)) return
  void navigateTo(to)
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
  <div class="space-y-6">
    <!-- 欢迎区：干净实体面，避免深色下发灰发亮 -->
    <div
      class="relative overflow-hidden rounded-2xl border border-default bg-default px-5 py-5 sm:px-6 sm:py-5"
    >
      <div
        class="pointer-events-none absolute inset-y-0 left-0 w-1 bg-primary"
        aria-hidden="true"
      />
      <div
        class="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/10 blur-3xl"
        aria-hidden="true"
      />
      <div class="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0 space-y-1">
          <p class="text-xs font-medium text-muted">
            {{ todayLabel }}
          </p>
          <h1 class="truncate text-2xl font-semibold tracking-tight text-highlighted sm:text-[1.75rem]">
            {{ greeting }}，{{ displayName }}
          </h1>
          <p class="text-sm text-muted">
            这是您的业务概览
          </p>
        </div>
        <div
          class="inline-flex items-center gap-2 self-start rounded-full border border-default bg-elevated px-3 py-1.5 text-xs text-toned sm:self-auto"
        >
          <span class="size-1.5 rounded-full bg-emerald-500" />
          数据实时同步
        </div>
      </div>
    </div>

    <!-- 统计卡：实体卡片 + 色条点缀，深浅色都干净 -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div
        v-for="(stat, index) in stats"
        :key="stat.key"
        class="dash-stat group relative overflow-hidden rounded-2xl border border-default bg-default transition-[border-color,box-shadow,transform] duration-200"
        :class="stat.navigable
          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-accented hover:shadow-sm'
          : 'cursor-default opacity-90'"
        :style="{ animationDelay: `${index * 50}ms` }"
        :role="stat.navigable ? 'link' : undefined"
        :tabindex="stat.navigable ? 0 : undefined"
        @click="onStatClick(stat)"
        @keydown.enter="onStatClick(stat)"
      >
        <div
          class="absolute inset-y-0 left-0 w-1 opacity-80"
          :class="colorMap[stat.color].bar"
          aria-hidden="true"
        />

        <div class="flex items-start justify-between gap-3 p-4 pl-5 sm:p-5 sm:pl-5">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm text-muted">
              {{ stat.label }}
            </p>
            <p class="mt-1.5 text-3xl font-semibold tabular-nums tracking-tight text-highlighted">
              <span
                v-if="pending"
                class="inline-block h-8 w-16 animate-pulse rounded-md bg-elevated"
              />
              <template v-else>{{ stat.value }}</template>
            </p>

            <div class="mt-2.5 flex flex-wrap items-center gap-2">
              <template v-if="!pending && stat.available && stat.trendUp !== null">
                <UBadge
                  :color="stat.trendUp ? 'success' : 'error'"
                  variant="subtle"
                  size="sm"
                  class="font-medium tabular-nums"
                >
                  <UIcon
                    :name="stat.trendUp ? 'i-heroicons-arrow-trending-up' : 'i-heroicons-arrow-trending-down'"
                    class="mr-1 size-3.5"
                  />
                  {{ stat.trend }}
                </UBadge>
                <span class="text-xs text-muted">较上周</span>
              </template>
              <template v-else-if="!pending">
                <span class="text-xs text-muted">
                  {{ stat.available ? `${stat.trend} 较上周` : '暂无数据' }}
                </span>
              </template>

              <span
                v-if="!pending && stat.weekNewLabel"
                class="text-xs text-toned"
              >
                · {{ stat.weekNewLabel }}
              </span>
            </div>
          </div>

          <div
            :class="[
              'flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-200 group-hover:scale-105',
              colorMap[stat.color].softBg,
              colorMap[stat.color].softRing,
              colorMap[stat.color].text,
            ]"
          >
            <UIcon :name="stat.icon" class="size-5" />
          </div>
        </div>
      </div>
    </div>

    <!-- 下半区：近期活动 + 快速操作（双栏结构不变） -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
      <UCard
        :ui="{
          root: 'bg-default ring-default',
          header: 'border-b border-default py-3.5 sm:px-5',
          body: 'sm:p-4',
        }"
      >
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <div class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                <UIcon name="i-heroicons-bolt" class="size-4" />
              </div>
              <div>
                <h2 class="text-sm font-semibold text-highlighted">
                  近期活动
                </h2>
                <p class="text-xs text-muted">
                  最近业务动态
                </p>
              </div>
            </div>
            <UButton
              variant="ghost"
              size="sm"
              color="neutral"
              class="cursor-pointer"
              trailing-icon="i-heroicons-arrow-right"
            >
              查看全部
            </UButton>
          </div>
        </template>

        <div class="space-y-0.5">
          <div
            v-for="item in activities"
            :key="item.id"
            class="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors duration-150 hover:bg-elevated cursor-pointer"
          >
            <div
              :class="[
                'flex size-9 shrink-0 items-center justify-center rounded-lg ring-1',
                colorMap[item.color].softBg,
                colorMap[item.color].softRing,
                colorMap[item.color].text,
              ]"
            >
              <UIcon :name="item.icon" class="size-4" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-highlighted">
                {{ item.title }}
              </p>
              <p class="mt-0.5 text-xs text-muted">
                {{ item.time }}
              </p>
            </div>
            <UIcon
              name="i-heroicons-chevron-right"
              class="size-4 text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100"
            />
          </div>
        </div>
      </UCard>

      <UCard
        :ui="{
          root: 'bg-default ring-default',
          header: 'border-b border-default py-3.5 sm:px-5',
          body: 'sm:p-4',
        }"
      >
        <template #header>
          <div class="flex items-center gap-2.5">
            <div class="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20 dark:text-amber-400">
              <UIcon name="i-heroicons-rocket-launch" class="size-4" />
            </div>
            <div>
              <h2 class="text-sm font-semibold text-highlighted">
                快速操作
              </h2>
              <p class="text-xs text-muted">
                常用入口一键直达
              </p>
            </div>
          </div>
        </template>

        <div class="grid grid-cols-2 gap-2.5">
          <button
            v-for="action in quickActions"
            :key="action.label"
            type="button"
            class="group flex items-start gap-3 rounded-xl border border-default bg-elevated/40 p-3 text-left transition-all duration-200 hover:border-accented hover:bg-elevated cursor-pointer"
            @click="onQuickAction(action.label)"
          >
            <div
              :class="[
                'flex size-9 shrink-0 items-center justify-center rounded-lg ring-1 transition-transform duration-200 group-hover:scale-105',
                colorMap[action.color].softBg,
                colorMap[action.color].softRing,
                colorMap[action.color].text,
              ]"
            >
              <UIcon :name="action.icon" class="size-4" />
            </div>
            <div class="min-w-0 pt-0.5">
              <p class="truncate text-sm font-medium text-highlighted">
                {{ action.label }}
              </p>
              <p class="mt-0.5 truncate text-xs text-muted">
                {{ action.desc }}
              </p>
            </div>
          </button>
        </div>
      </UCard>
    </div>
  </div>
</template>

<style scoped>
/* 统计卡入场 */
.dash-stat {
  animation: dash-rise 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes dash-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dash-stat {
    animation: none;
  }

  .dash-stat:hover {
    transform: none;
  }
}
</style>
