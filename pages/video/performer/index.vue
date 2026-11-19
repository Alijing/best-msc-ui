<script setup lang="ts">
useHead({
  title: "演员管理",
});

</script>

<template>
  <div class="flex flex-col h-full">
    <div class="mb-4 shrink-0">
      <h1 class="text-2xl font-bold">演员管理</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
        演员管理。展示演员列表，支持分页、排序、搜索等操作。
      </p>
    </div>

    <div class="flex-1 min-h-0">
      <PerformerList />
    </div>
  </div>
</template>
