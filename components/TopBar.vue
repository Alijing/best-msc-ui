<script setup lang="ts">
import type { MenuNode } from '~/stores/types/menu'
import { useAppStore } from '~/stores/app.store'
import { isNavigableMenu } from '~/utils/menu'

interface BreadcrumbItem {
  name: string
  /** 只有带 path 才可跳转；目录等无落地页时不传 */
  path?: string
}

defineProps<{
  breadcrumbs?: BreadcrumbItem[]
}>()

const appStore = useAppStore()
const userStore = useUserStore()
const logoutWithConfirm = useLogout()

// 切换侧边栏折叠状态
function toggleSidebar() {
  appStore.toggleSidebar()
}

// 切换全屏
function toggleFullscreen() {
  appStore.toggleFullscreen()
}

/** 全局菜单搜索：⌘K / Ctrl+K 唤起的命令面板 */
const searchOpen = ref(false)

defineShortcuts({
  meta_k: {
    handler: () => {
      searchOpen.value = true
    },
    // 在输入框内也允许唤起搜索
    usingInput: true
  }
})

/** 扁平化所有可跳转菜单，并附上所在分组作为描述 */
const searchGroups = computed(() => {
  const closeSearch = () => {
    searchOpen.value = false
  }

  const menuItems: Array<{
    label: string
    suffix?: string
    icon: string
    to: string
    onSelect: () => void
  }> = []

  const walk = (nodes: MenuNode[], parents: string[]) => {
    for (const node of nodes) {
      if (isNavigableMenu(node.type, node.children) && node.path) {
        menuItems.push({
          label: node.name,
          suffix: parents.join(' / ') || undefined,
          icon: node.icon || 'i-heroicons-document',
          to: node.path,
          onSelect: closeSearch
        })
      }
      if (node.children?.length) {
        walk(node.children, [...parents, node.name])
      }
    }
  }

  walk(userStore.menus || [], [])

  return [
    {
      id: 'quick',
      label: '快捷入口',
      items: [
        {
          label: '首页',
          icon: 'i-heroicons-home',
          to: '/',
          onSelect: closeSearch
        }
      ]
    },
    {
      id: 'menus',
      label: '菜单',
      items: menuItems
    }
  ]
})
</script>

<template>
  <header class="shrink-0 border-b border-default bg-default">
    <div class="flex h-16 items-center justify-between gap-3 px-4">
      <!-- 左侧：折叠按钮和面包屑 -->
      <div class="flex min-w-0 items-center gap-3">
        <!-- 折叠按钮 -->
        <UButton
          color="neutral"
          variant="ghost"
          square
          :icon="
            appStore.sidebarCollapsed
              ? 'i-heroicons-bars-3-bottom-right'
              : 'i-heroicons-bars-3-bottom-left'
          "
          :aria-label="appStore.sidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'"
          @click="toggleSidebar"
        />

        <!-- 全局菜单搜索：窄屏图标，宽屏展示快捷键提示 -->
        <UButton
          color="neutral"
          variant="ghost"
          square
          icon="i-heroicons-magnifying-glass"
          aria-label="搜索菜单"
          title="搜索菜单"
          class="lg:hidden"
          @click="searchOpen = true"
        />
        <button
          type="button"
          class="hidden h-9 items-center gap-2 rounded-lg border border-default bg-muted px-2.5 text-sm text-muted transition-colors hover:border-primary/40 hover:text-highlighted lg:flex"
          aria-label="搜索菜单"
          @click="searchOpen = true"
        >
          <UIcon
            name="i-heroicons-magnifying-glass"
            class="size-4 shrink-0"
          />
          <span>搜索菜单</span>
          <span class="ms-3 flex items-center gap-0.5 text-[11px] text-dimmed">
            <UKbd value="meta" />
            <UKbd>K</UKbd>
          </span>
        </button>

        <!-- 面包屑导航：有 path 可跳转，目录等无 path 仅展示文本 -->
        <nav
          v-if="breadcrumbs && breadcrumbs.length > 0"
          class="hidden min-w-0 items-center gap-2 md:flex"
          aria-label="面包屑"
        >
          <template
            v-for="(crumb, index) in breadcrumbs"
            :key="index"
          >
            <NuxtLink
              v-if="crumb.path && index < breadcrumbs.length - 1"
              :to="crumb.path"
              class="truncate text-sm text-muted transition-colors hover:text-primary"
            >
              {{ crumb.name }}
            </NuxtLink>
            <span
              v-else
              class="truncate text-sm"
              :class="
                index === breadcrumbs.length - 1 ? 'font-medium text-highlighted' : 'text-muted'
              "
              :aria-current="index === breadcrumbs.length - 1 ? 'page' : undefined"
            >
              {{ crumb.name }}
            </span>

            <UIcon
              v-if="index < breadcrumbs.length - 1"
              name="i-heroicons-chevron-right"
              class="size-4 shrink-0 text-dimmed"
            />
          </template>
        </nav>
      </div>

      <!-- 右侧：操作按钮 -->
      <div class="flex shrink-0 items-center gap-1">
        <!-- 通知下拉 -->
        <NotificationDropdown />

        <!-- 全屏切换 -->
        <UButton
          color="neutral"
          variant="ghost"
          square
          :icon="
            appStore.isFullscreen
              ? 'i-heroicons-arrows-pointing-in'
              : 'i-heroicons-arrows-pointing-out'
          "
          :aria-label="appStore.isFullscreen ? '退出全屏' : '全屏'"
          :title="appStore.isFullscreen ? '退出全屏' : '全屏'"
          @click="toggleFullscreen"
        />

        <!-- 主题切换 -->
        <UColorModeButton />

        <!-- 用户下拉菜单 -->
        <UserDropdown @logout="logoutWithConfirm" />
      </div>
    </div>

    <!-- ⌘K 菜单搜索面板 -->
    <UModal
      v-model:open="searchOpen"
      title="搜索菜单"
      :close="false"
      :ui="{ content: 'p-0 sm:max-w-xl' }"
    >
      <template #content>
        <UCommandPalette
          :groups="searchGroups"
          placeholder="搜索菜单..."
          :close="true"
          @update:open="searchOpen = $event"
        />
      </template>
    </UModal>
  </header>
</template>
