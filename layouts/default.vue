<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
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

/** 当前路由是否命中该菜单（支持子路径，如 /system/user/123） */
function isPathActive(path?: string): boolean {
  if (!path) return false
  if (path === '/') return route.path === '/'
  return route.path === path || route.path.startsWith(`${path}/`)
}

/** 目录/菜单下是否存在命中当前路由的节点 */
function containsActiveMenu(node: MenuNode): boolean {
  if (isNavigableMenu(node.type, node.children) && isPathActive(node.path)) {
    return true
  }
  return Boolean(node.children?.some((child) => containsActiveMenu(child)))
}

/** 后端菜单树 → Nuxt UI NavigationMenu 数据 */
function toNavItems(nodes: MenuNode[]): NavigationMenuItem[] {
  return nodes.map((node) => {
    const isDirectory = isMenuDirectory(node.type, node.children)
    const children = node.children?.length ? toNavItems(node.children) : undefined
    const active = containsActiveMenu(node)

    const item: NavigationMenuItem = {
      label: node.name,
      icon: node.icon || (isDirectory ? 'i-heroicons-folder' : 'i-heroicons-document'),
      value: `menu-${node.id}`
    }

    if (children?.length) {
      item.children = children
      // 深层分组默认展开（NavigationMenu 的嵌套 Accordion 只认 defaultOpen）
      if (active) {
        item.defaultOpen = true
      }
      // 目录只负责展开，不参与路由跳转
      if (!isDirectory && node.path) {
        item.to = node.path
      }
    } else if (!isDirectory && node.path) {
      item.to = node.path
    }

    if (active) {
      item.active = true
      // 选中项：主色浅底 + 主色文字（覆盖默认灰色 pill）
      item.class = 'before:bg-primary/10'
    }

    return item
  })
}

const navItems = computed<NavigationMenuItem[]>(() => toNavItems(userStore.menus || []))

/** SSR / 会话恢复期间显示骨架，避免侧栏先空后闪 */
const isMenuLoading = computed(() => !isHydrated.value || !userStore.menus.length)

/** 受控展开项：默认展开当前路由所在分组 */
const openMenus = ref<string[]>([])

function syncOpenMenus() {
  const ids: string[] = []

  const walk = (nodes: MenuNode[]) => {
    for (const node of nodes) {
      if (node.children?.length && containsActiveMenu(node)) {
        ids.push(`menu-${node.id}`)
        walk(node.children)
      }
    }
  }

  walk(userStore.menus || [])
  openMenus.value = ids
}

watch([() => userStore.menus, () => route.path], syncOpenMenus, {
  immediate: true,
  deep: true
})

const navUi = computed(() => ({
  link: ['h-10 rounded-lg', appStore.sidebarCollapsed && 'justify-center px-0'],
  linkLeadingIcon: 'size-5',
  childList: 'ms-4',
  childLink: ['min-h-9 rounded-lg', appStore.sidebarCollapsed && 'justify-center']
}))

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
            class="flex h-10 items-center gap-2.5 rounded-lg px-1.5"
          >
            <div class="size-5 shrink-0 animate-pulse rounded bg-elevated" />
            <div
              v-if="!appStore.sidebarCollapsed"
              class="h-3.5 animate-pulse rounded bg-elevated"
              :style="{ width: `${54 + (i % 3) * 12}%` }"
            />
          </div>
        </div>

        <UNavigationMenu
          v-else-if="navItems.length"
          v-model="openMenus"
          :items="navItems"
          :collapsed="appStore.sidebarCollapsed"
          orientation="vertical"
          type="multiple"
          tooltip
          popover
          class="w-full"
          :ui="navUi"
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
