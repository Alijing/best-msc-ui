<script setup lang="ts">
/**
 * 按钮级权限包裹组件（SPA / SSR 均可靠）
 * 优先用本组件或 v-if="hasPerm(code)"，不要把自定义指令直接绑在 UButton 上
 */
const props = withDefaults(
  defineProps<{
    /** 完整权限码，或码数组（默认任一命中即可） */
    code?: string | string[] | null;
    /** 为 true 时需全部命中 */
    all?: boolean;
  }>(),
  {
    code: undefined,
    all: false,
  },
);

const { hasAnyPerm, hasAllPerm } = usePermission();

const allowed = computed(() => {
  if (props.code == null || props.code === "") {
    return true;
  }
  const codes = Array.isArray(props.code) ? props.code : [props.code];
  if (!codes.length) {
    return true;
  }
  return props.all ? hasAllPerm(...codes) : hasAnyPerm(...codes);
});
</script>

<template>
  <slot v-if="allowed" />
</template>
