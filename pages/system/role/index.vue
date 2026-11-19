<script setup lang="ts">
useHead({
  title: '角色管理'
})
</script>

<template>
  <div class="flex flex-col h-full">
    <div class="mb-4 shrink-0">
      <h1 class="text-2xl font-bold">角色管理</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">角色管理。展示角色列表，支持分页、排序、搜索等操作。</p>
    </div>

    <div class="flex-1 min-h-0">
      <RoleList />
    </div>
  </div>
</template>
