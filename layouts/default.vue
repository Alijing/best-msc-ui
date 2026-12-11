<script setup lang="ts">
import { useAppStore } from '~/stores/app.store'
import type { MenuNode } from '~/stores/types/menu'

const appStore = useAppStore()
const userStore = useUserStore()
const route = useRoute()

// 水合前统一显示骨架，避免 SSR 与客户端首帧菜单结构不一致
const isHydrated = ref(false)
onMounted(() => {
  isHydrated.value = true
})

/** SSR / 会话恢复期间显示骨架，避免侧栏先空后闪 */
const isMenuLoading = computed(() => !isHydrated.value || !userStore.menus.length)

// 面包屑生成（仅在客户端）；目录无 path，顶栏按文本展示不可跳转
const breadcrumbs = computed(() => {
  if (!import.meta.client) return [{ name: '首页', path: '/' }]

  const crumbs: Array<{ name: string; path?: string }> = []

  const findPath = (menuItems: MenuNode[], currentPath: string): boolean => {
    for (const item of menuItems) {
      // 目录仅作为分组，不作为当前页匹配项
      if (isNavigableMenu(item.type, item.children) && item.path === currentPath) {
        crumbs.push({ name: item.name, path: item.path })
        return true
      }
      if (item.children && findPath(item.children, currentPath)) {
        crumbs.unshift({
          name: item.name,
          // 目录没有落地页，不写入 path，避免顶栏误跳转
          path: isNavigableMenu(item.type, item.children) ? item.path : undefined
        })
        return true
      }
    }
    return false
  }

  findPath(userStore.menus || [], route.path)
  return [{ name: '首页', path: '/' }, ...crumbs]
})
</script>

<template>
  <div class="layout-default flex h-screen bg-muted">
    <!-- 左侧边栏 -->
    <aside
      :class="appStore.sidebarCollapsed ? 'w-16' : 'w-64'"
      class="flex shrink-0 flex-col overflow-hidden border-r border-default bg-default transition-[width] duration-300 ease-in-out"
    >
      <!-- Logo -->
      <NuxtLink
        to="/"
        aria-label="Best MSC 首页"
        class="flex h-16 shrink-0 items-center gap-2.5 border-b border-default px-3"
        :class="appStore.sidebarCollapsed && 'justify-center px-0'"
      >
        <img
          src="/favicon.svg"
          alt=""
          class="size-8 shrink-0 rounded-lg"
        />
        <div
          v-if="!appStore.sidebarCollapsed"
          class="min-w-0"
        >
          <p class="truncate text-sm font-semibold text-highlighted">Best MSC</p>
          <p class="truncate text-[11px] leading-4 text-muted">后台管理系统</p>
        </div>
      </NuxtLink>

      <!-- 菜单列表 -->
      <nav
        class="flex-1 overflow-y-auto overflow-x-hidden px-2 py-3"
        aria-label="主菜单"
      >
        <!-- 会话恢复中的骨架 -->
        <div
          v-if="isMenuLoading"
          class="space-y-1 px-1"
          aria-hidden="true"
        >
          <div
            v-for="i in 6"
            :key="i"
            class="flex h-12 items-center gap-2.5 rounded-full px-1.5"
          >
            <div class="size-5 shrink-0 animate-pulse rounded bg-elevated" />
            <div
              v-if="!appStore.sidebarCollapsed"
              class="h-3.5 animate-pulse rounded bg-elevated"
              :style="{ width: `${54 + (i % 3) * 12}%` }"
            />
          </div>
        </div>

        <SidebarNav
          v-else-if="userStore.menus.length"
          :menus="userStore.menus"
          :collapsed="appStore.sidebarCollapsed"
        />

        <p
          v-else
          class="px-2 py-6 text-center text-xs text-muted"
        >
          暂无可用菜单
        </p>
      </nav>

      <!-- 底部用户卡片 -->
      <SidebarUserCard />
    </aside>

    <!-- 主内容区 -->
    <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
      <!-- 顶栏 -->
      <TopBar :breadcrumbs="breadcrumbs" />

      <!-- 页面内容 -->
      <main class="flex-1 overflow-y-auto p-6">
        <slot />
      </main>
    </div>
  </div>
</template>
