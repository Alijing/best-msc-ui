<script setup lang="ts">
useHead({
  title: '操作日志'
})
</script>

<template>
  <div class="flex flex-col h-full">
    <div class="mb-4 shrink-0">
      <h1 class="text-2xl font-bold">操作日志</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
        查看系统操作审计记录，支持筛选、详情与批量删除。
      </p>
    </div>

    <div class="flex-1 min-h-0">
      <OperLogList />
    </div>
  </div>
</template>
