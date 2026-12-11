<template>
  <div class="menu-tree">
    <!-- 搜索 + 展开/折叠 -->
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <UInput
        :model-value="nameFilterValue"
        placeholder="搜索菜单名称..."
        icon="i-heroicons-magnifying-glass"
        class="min-w-[200px] flex-1"
        :ui="{ trailing: 'pe-1' }"
        @update:model-value="debouncedSearch"
      >
        <template
          v-if="nameFilterValue?.length"
          #trailing
        >
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            icon="i-lucide-circle-x"
            aria-label="Clear input"
            @click="setNameFilterValue('')"
          />
        </template>
      </UInput>
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-lucide-chevrons-up-down"
        @click="expandAll"
      >
        展开全部
      </UButton>
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-lucide-chevrons-down-up"
        @click="collapseAll"
      >
        折叠全部
      </UButton>
    </div>
    <p class="mb-3 text-xs text-gray-500 dark:text-gray-400">
      拖拽手柄仅支持根菜单同级排序；拖动时会自动折叠子节点。
    </p>

    <div class="relative min-h-[240px]">
      <TableSkeleton
        v-if="menuStore.isLoading && menuStore.getMenuTree.length === 0"
        class="absolute inset-0 z-10 bg-default px-1"
        :columns="4"
        :rows="6"
      />

      <div
        v-else-if="!menuStore.isLoading && menuStore.getMenuTree.length === 0"
        class="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-default px-6 py-12"
      >
        <UIcon
          name="i-heroicons-queue-list"
          class="size-10 text-gray-400"
        />
        <p class="text-sm text-gray-500 dark:text-gray-400">
          暂无菜单，请先新增根菜单
        </p>
        <UButton
          icon="i-heroicons-plus"
          @click="openAddDialog()"
        >
          新增根菜单
        </UButton>
      </div>

      <UTable
        v-else
        ref="table"
        v-model:expanded="expanded"
        v-model:column-filters="columnFilters"
        :data="menuStore.getMenuTree"
        :columns="columns"
        :loading="menuStore.isLoading && menuStore.getMenuTree.length > 0"
        :get-row-id="(row: MenuNode) => String(row.id)"
        :get-sub-rows="(row: MenuNode) => row.children || []"
        empty="暂无菜单"
        class="flex-1"
        :ui="{
          base: 'border-separate border-spacing-0',
          tbody: 'menu-tbody [&>tr]:last:[&>td]:border-b-0',
          tr: 'group hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors',
          td: 'empty:p-0 group-has-[td:not(:empty)]:border-b border-default',
        }"
      />
    </div>

    <!-- 新增/编辑菜单弹窗 -->
    <MenuFormDialog
      v-model:open="showMenuDialog"
      :menu-id="currentMenuId"
      :parent-id="currentParentId"
      :parent-name="currentParentName"
      :has-children="currentHasChildren"
      :mode="dialogMode"
      @success="onMenuSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  h,
  resolveComponent,
  ref,
  onMounted,
  useTemplateRef,
} from "vue";
import { useDebounceFn } from "@vueuse/core";
import { useSortable } from "@vueuse/integrations/useSortable";
import type { TableColumn } from "@nuxt/ui";
import type { MenuNode } from "~/stores/types/menu";
import { useMenuStore } from "~/stores/menu.store";

const menuStore = useMenuStore();
const toast = useToast();
const { hasPerm } = usePermission();
const UTable = resolveComponent("UTable");
const UButton = resolveComponent("UButton");
const UIcon = resolveComponent("UIcon");
const UBadge = resolveComponent("UBadge");

// 菜单管理完整权限码
const permAdd = buildPermCode(PERM_KEY.MENU, "add");
const permModify = buildPermCode(PERM_KEY.MENU, "modify");
const permDelete = buildPermCode(PERM_KEY.MENU, "delete");

const table = useTemplateRef<any>("table");

const showMenuDialog = ref(false);
const currentMenuId = ref<number | string | null>(null);
const currentParentId = ref<number | string>(MENU_ROOT_PARENT_ID);
const currentParentName = ref("");
const currentHasChildren = ref(false);
const dialogMode = ref<"add" | "edit">("add");

function openAddDialog(parentMenu?: MenuNode) {
  if (parentMenu && !isMenuDirectory(parentMenu.type, parentMenu.children)) {
    toast.add({
      title: "提示",
      description: "菜单节点不能新增下级，请选择目录节点",
      color: "warning",
    });
    return;
  }

  currentMenuId.value = null;
  currentParentId.value = parentMenu?.id ?? MENU_ROOT_PARENT_ID;
  currentParentName.value = parentMenu?.name ?? "";
  currentHasChildren.value = false;
  dialogMode.value = "add";
  showMenuDialog.value = true;
}

function openEditDialog(menu: MenuNode) {
  currentMenuId.value = menu.id;
  currentParentId.value = menu.parentId ?? MENU_ROOT_PARENT_ID;
  currentParentName.value = "";
  currentHasChildren.value = Boolean(menu.children?.length);
  dialogMode.value = "edit";
  showMenuDialog.value = true;
}

function onMenuSuccess() {
  loadMenuTree();
}

function handleDeleteClick(menu: MenuNode) {
  emit("delete", menu);
}

const DragHandle = h(
  "div",
  {
    class:
      "drag-handle cursor-move p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded",
  },
  [
    h(UIcon, {
      name: "i-lucide-grip-vertical",
      class: "w-4 h-4 text-gray-400",
    }),
  ],
);

const nameFilterValue = computed(
  () => table.value?.tableApi?.getColumn("name")?.getFilterValue() as string,
);

function setNameFilterValue(value: string) {
  table.value?.tableApi?.getColumn("name")?.setFilterValue(value);
}

useSortable<MenuNode>(".menu-tbody", menuStore.menus, {
  animation: 150,
  handle: ".drag-handle",
  // 拖动前折叠，保证 tbody 行序与根 menus 一一对应
  onStart: () => {
    expanded.value = {};
  },
  onEnd: async (evt) => {
    const { oldIndex, newIndex } = evt;
    if (
      oldIndex === undefined ||
      newIndex === undefined ||
      oldIndex === newIndex
    ) {
      return;
    }

    const item = menuStore.menus.splice(oldIndex, 1)[0];
    if (!item) return;
    menuStore.menus.splice(newIndex, 0, item);

    const sortData = menuStore.menus.map((menu: MenuNode, index: number) => ({
      id: menu.id,
      sort: index,
    }));

    await menuStore.sortMenu(sortData);
  },
});

const columns: TableColumn<MenuNode>[] = [
  {
    accessorKey: "name",
    header: "名称",
    enableColumnFilter: true,
    filterFn: (row, columnId, filterValue) => {
      if (!filterValue) return true;

      const searchValue = filterValue.toLowerCase();

      function checkNode(node: MenuNode): boolean {
        if (node.name?.toLowerCase().includes(searchValue)) {
          return true;
        }

        if (node.children && node.children.length > 0) {
          return node.children.some((child) => checkNode(child));
        }

        return false;
      }

      return checkNode(row.original);
    },
    cell: ({ row }) => {
      return h(
        "div",
        {
          style: {
            paddingLeft: `${row.depth * 1.5}rem`,
          },
          class: "flex items-center gap-2",
        },
        [
          row.depth === 0 ? DragHandle : null,
          h(UButton, {
            key: `expand-${String(row.id)}-${row.getIsExpanded()}`,
            color: "neutral",
            variant: "ghost",
            size: "xs",
            icon: row.getIsExpanded() ? "i-lucide-minus" : "i-lucide-plus",
            class: !row.getCanExpand() && "invisible",
            ui: {
              base: "p-0 rounded-sm",
              leadingIcon: "size-4",
            },
            onClick: row.getToggleExpandedHandler(),
          }),
          row.original.icon
            ? h(UIcon, { name: row.original.icon, class: "w-5 h-5" })
            : h(UIcon, {
                name: isMenuDirectory(
                  row.original.type,
                  row.original.children,
                )
                  ? "i-heroicons-folder"
                  : "i-heroicons-document",
                class: "w-5 h-5 text-gray-400",
              }),
          h("span", { class: "font-medium" }, row.getValue("name")),
        ],
      );
    },
  },
  {
    accessorKey: "type",
    header: "类型",
    cell: ({ row }) => {
      const directory = isMenuDirectory(
        row.original.type,
        row.original.children,
      );
      return h(
        UBadge,
        {
          color: directory ? "neutral" : "primary",
          variant: "soft",
        },
        () => (directory ? MENU_TYPE_LABEL[MENU_TYPE.DIRECTORY] : MENU_TYPE_LABEL[MENU_TYPE.MENU]),
      );
    },
  },
  {
    accessorKey: "path",
    header: "菜单地址",
    cell: ({ row }) => {
      const path = row.getValue("path") as string;
      return h(
        "span",
        { class: "text-sm text-gray-600 dark:text-gray-400" },
        path || "-",
      );
    },
  },
  {
    accessorKey: "permKey",
    header: "权限Key",
    cell: ({ row }) => {
      const permKey = row.getValue("permKey") as string;
      return h(
        "span",
        { class: "text-sm text-gray-600 dark:text-gray-400" },
        permKey || "-",
      );
    },
  },
  {
    accessorKey: "permission",
    header: "按钮权限",
    cell: ({ row }) => {
      const directory = isMenuDirectory(
        row.original.type,
        row.original.children,
      );
      if (directory) {
        return h("span", { class: "text-sm text-muted" }, "-");
      }
      const permissions = normalizePermissionList(row.original.permission);
      if (!permissions.length) {
        return h("span", { class: "text-sm text-muted" }, "未配置");
      }
      return h(
        "div",
        { class: "flex flex-wrap gap-1" },
        permissions.map((value) => {
          const label =
            MENU_PERMISSION_OPTIONS.find((opt) => opt.value === value)
              ?.label ?? value;
          return h(
            UBadge,
            { color: "neutral", variant: "subtle", size: "sm" },
            () => label,
          );
        }),
      );
    },
  },
  {
    accessorKey: "status",
    header: "状态",
    cell: ({ row }) => {
      const enabled = row.original.status !== 0;
      return h(
        UBadge,
        {
          color: enabled ? "success" : "neutral",
          variant: "soft",
        },
        () => (enabled ? "启用" : "禁用"),
      );
    },
  },
  {
    id: "actions",
    header: "操作",
    enableSorting: false,
    meta: {
      class: {
        th: "w-56 text-center",
        td: "w-56 text-center",
      },
    },
    cell: ({ row }) => {
      const menu = row.original;
      const canAddChild = isMenuDirectory(menu.type, menu.children);
      const actions = [];

      if (canAddChild && hasPerm(permAdd)) {
        actions.push(
          h(
            UButton,
            {
              size: "xs",
              variant: "ghost",
              icon: "i-heroicons-plus",
              color: "primary",
              onClick: () => openAddDialog(menu),
            },
            () => "新增下级",
          ),
        );
      }

      if (hasPerm(permModify)) {
        actions.push(
          h(
            UButton,
            {
              size: "xs",
              variant: "ghost",
              icon: "i-heroicons-pencil",
              color: "info",
              onClick: () => openEditDialog(menu),
            },
            () => "编辑",
          ),
        );
      }

      if (hasPerm(permDelete)) {
        actions.push(
          h(
            UButton,
            {
              size: "xs",
              variant: "ghost",
              icon: "i-heroicons-trash",
              color: "error",
              onClick: () => handleDeleteClick(menu),
            },
            () => "删除",
          ),
        );
      }

      return h("div", { class: "flex gap-2 justify-center" }, actions);
    },
  },
];

const expanded = ref<Record<string | number, boolean>>({});

const columnFilters = ref([
  {
    id: "name",
    value: "",
  },
]);

const debouncedSearch = useDebounceFn((value: string) => {
  setNameFilterValue(value);

  if (value) {
    expandMatchingNodes(menuStore.getMenuTree, value.toLowerCase());
  } else {
    const firstNodeId = menuStore.getMenuTree[0]?.id;
    expanded.value = firstNodeId ? { [firstNodeId]: true } : {};
  }
}, 500);

function collectExpandableIds(
  nodes: MenuNode[],
  acc: Record<string | number, boolean> = {},
): Record<string | number, boolean> {
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      acc[node.id] = true;
      collectExpandableIds(node.children, acc);
    }
  }
  return acc;
}

function expandAll() {
  expanded.value = collectExpandableIds(menuStore.getMenuTree);
}

function collapseAll() {
  expanded.value = {};
}

function expandMatchingNodes(nodes: MenuNode[], searchValue: string): boolean {
  let hasMatch = false;

  function checkAndExpand(
    node: MenuNode,
    parentIds: (string | number)[] = [],
  ): boolean {
    const isMatch = node.name?.toLowerCase().includes(searchValue);

    let hasMatchingChild = false;
    if (node.children && node.children.length > 0) {
      hasMatchingChild = node.children.some((child) =>
        checkAndExpand(child, [...parentIds, node.id]),
      );
    }

    if (isMatch || hasMatchingChild) {
      hasMatch = true;
      parentIds.forEach((id) => {
        expanded.value[id] = true;
      });
      if (node.children && node.children.length > 0) {
        expanded.value[node.id] = true;
      }
    }

    return isMatch || hasMatchingChild;
  }

  nodes.forEach((node) => checkAndExpand(node));

  return hasMatch;
}

const emit = defineEmits<{
  delete: [node: MenuNode];
}>();

async function loadMenuTree() {
  try {
    await menuStore.fetchMenuTree();
    const firstNodeId = menuStore.getMenuTree[0]?.id;
    expanded.value = firstNodeId ? { [firstNodeId]: true } : {};
  } catch (error) {
    console.error("[MenuTree] 加载菜单树失败:", error);
  }
}

defineExpose({
  loadMenuTree,
  openAddDialog,
});

onMounted(async () => {
  await loadMenuTree();
});
</script>

<style scoped>
.menu-tree {
  width: 100%;
}
</style>
