<script setup lang="ts">
import { useAppStore } from '~/stores/app.store'

const appStore = useAppStore()
const userStore = useUserStore()
const logoutWithConfirm = useLogout()

const displayName = computed(() => userStore.user?.nickname || userStore.user?.username || '用户')

const roleLabel = computed(() => {
  const roles = userStore.user?.roles || []
  if (roles.includes('ADMIN')) {
    return '管理员'
  }
  return roles[0] || '普通用户'
})
</script>

<template>
  <div class="shrink-0 border-t border-default bg-default p-2">
    <!-- 展开态：头像 + 昵称/角色 + 退出 -->
    <div
      v-if="!appStore.sidebarCollapsed"
      class="flex items-center gap-2.5 rounded-lg px-1.5 py-1"
    >
      <UAvatar
        :src="userStore.user?.avatar || undefined"
        :alt="displayName"
        size="sm"
      />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-highlighted">{{ displayName }}</p>
        <p class="truncate text-xs text-muted">{{ roleLabel }}</p>
      </div>
      <UTooltip
        text="退出登录"
        :content="{ side: 'top' }"
      >
        <UButton
          color="neutral"
          variant="ghost"
          square
          size="sm"
          icon="i-heroicons-arrow-left-on-rectangle"
          aria-label="退出登录"
          @click="logoutWithConfirm"
        />
      </UTooltip>
    </div>

    <!-- 收起态：只保留头像和退出入口，并补上提示 -->
    <div
      v-else
      class="flex flex-col items-center gap-2 py-1"
    >
      <UTooltip
        :text="displayName"
        :content="{ side: 'right' }"
      >
        <UAvatar
          :src="userStore.user?.avatar || undefined"
          :alt="displayName"
          size="sm"
        />
      </UTooltip>
      <UTooltip
        text="退出登录"
        :content="{ side: 'right' }"
      >
        <UButton
          color="neutral"
          variant="ghost"
          square
          size="sm"
          icon="i-heroicons-arrow-left-on-rectangle"
          aria-label="退出登录"
          @click="logoutWithConfirm"
        />
      </UTooltip>
    </div>
  </div>
</template>
