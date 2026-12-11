<script setup lang="ts">
import { h, resolveComponent } from "vue";
import type { TableColumn } from "@nuxt/ui";
import type { ExpandedState } from "@tanstack/vue-table";
import type { DepartmentNode, DepartmentOption } from "~/stores/types/department";
import ConfirmDialog from "~/components/ConfirmDialog.vue";

/** 与后端约定一致：根部门 parentId 为 -1 */
const ROOT_PARENT_ID = "-1";

const departmentStore = useDepartmentStore();
const { hasPerm } = usePermission();
const overlay = useOverlay();
const toast = useToast();

const permAdd = buildPermCode(PERM_KEY.DEPARTMENT, "add");
const permModify = buildPermCode(PERM_KEY.DEPARTMENT, "modify");
const permDelete = buildPermCode(PERM_KEY.DEPARTMENT, "delete");
const permQuery = buildPermCode(PERM_KEY.DEPARTMENT, "query");

const keyword = ref("");
const expanded = ref<ExpandedState>({});
const formDialogOpen = ref(false);
const currentDepartment = ref<DepartmentNode | null>(null);
const presetParentId = ref(ROOT_PARENT_ID);
const parentOptions = ref<DepartmentOption[]>([
  { label: "无（根部门）", value: ROOT_PARENT_ID },
]);

const UBadge = resolveComponent("UBadge");
const UButton = resolveComponent("UButton");
const UIcon = resolveComponent("UIcon");
const UTooltip = resolveComponent("UTooltip");

const displayTree = computed(() =>
  filterTree(departmentStore.list, keyword.value),
);

const columns: TableColumn<DepartmentNode>[] = [
  {
    accessorKey: "name",
    header: "部门名称",
    cell: ({ row }) =>
      h(
        "div",
        {
          class: "flex items-center gap-2",
          style: { paddingLeft: `${row.depth * 1.5}rem` },
        },
        [
          h(UButton, {
            color: "neutral",
            variant: "ghost",
            size: "xs",
            icon: row.getIsExpanded() ? "i-lucide-minus" : "i-lucide-plus",
            class: row.getCanExpand() ? "" : "invisible",
            ui: {
              base: "p-0 rounded-sm",
              leadingIcon: "size-4",
            },
            onClick: row.getToggleExpandedHandler(),
          }),
          h("span", { class: "font-medium" }, row.original.name || "-"),
        ],
      ),
  },
  {
    accessorKey: "status",
    header: "状态",
    cell: ({ row }) => {
      const enabled = row.original.status !== 1;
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
    accessorKey: "remarks",
    header: "备注",
    cell: ({ row }) => renderRemarks(row.original.remarks),
  },
  {
    accessorKey: "createTime",
    header: "创建时间",
    cell: ({ row }) => row.original.createTime || "-",
  },
  {
    id: "actions",
    header: "操作",
    enableSorting: false,
    meta: {
      class: {
        th: "w-72 text-center",
        td: "w-72 text-center",
      },
    },
    cell: ({ row }) => renderActions(row.original),
  },
];

watch(
  () => [keyword.value, departmentStore.list] as const,
  () => {
    if (keyword.value.trim()) {
      expanded.value = true;
      return;
    }
    const next: Record<string, boolean> = {};
    for (const node of departmentStore.list) {
      if (node.children?.length) {
        next[String(node.id)] = true;
      }
    }
    expanded.value = next;
  },
  { immediate: true },
);

onMounted(async () => {
  try {
    await Promise.all([
      departmentStore.fetchList(),
      departmentStore.fetchSimpleTree(),
    ]);
  } catch (error) {
    console.error("[DepartmentTree] 初始化失败:", error);
  }
});

function renderRemarks(remarks: string | null | undefined) {
  const text = remarks?.trim() || "";
  if (!text) {
    return "-";
  }
  return h(UTooltip, { text }, () =>
    h("div", { class: "max-w-[220px] truncate" }, text),
  );
}

function renderActions(item: DepartmentNode) {
  const buttons = [];
  if (hasPerm(permAdd)) {
    buttons.push(
      h(
        UButton,
        {
          variant: "ghost",
          size: "xs",
          color: "primary",
          onClick: () => handleAdd(item),
        },
        () => [
          h(UIcon, { name: "i-heroicons-plus-20-solid" }),
          " 下级",
        ],
      ),
    );
  }
  if (hasPerm(permModify)) {
    buttons.push(
      h(
        UButton,
        {
          variant: "ghost",
          size: "xs",
          color: "success",
          onClick: () => handleEdit(item),
        },
        () => [
          h(UIcon, { name: "i-heroicons-pencil-square-20-solid" }),
          " 编辑",
        ],
      ),
    );
  }
  if (hasPerm(permDelete)) {
    buttons.push(
      h(
        UButton,
        {
          variant: "ghost",
          size: "xs",
          color: "error",
          onClick: () => handleDelete(item),
        },
        () => [
          h(UIcon, { name: "i-heroicons-trash-20-solid" }),
          " 删除",
        ],
      ),
    );
  }
  return h("div", { class: "flex justify-center gap-1" }, buttons);
}

function getRowId(row: DepartmentNode) {
  return String(row.id);
}

function getSubRows(row: DepartmentNode) {
  return row.children?.length ? row.children : undefined;
}

function filterTree(nodes: DepartmentNode[], rawKeyword: string): DepartmentNode[] {
  const q = rawKeyword.trim().toLowerCase();
  if (!q) {
    return nodes;
  }
  const result: DepartmentNode[] = [];
  for (const node of nodes) {
    const matched = [node.name, node.remarks].some((value) =>
      value?.toLowerCase().includes(q),
    );
    if (matched) {
      result.push(node);
      continue;
    }
    const children = filterTree(node.children ?? [], rawKeyword);
    if (children.length) {
      result.push({ ...node, children });
    }
  }
  return result;
}

function countNodes(item: DepartmentNode): number {
  return 1 + (item.children ?? []).reduce((sum, child) => sum + countNodes(child), 0);
}

function collectIds(item: DepartmentNode): Array<string | number> {
  return [item.id, ...(item.children ?? []).flatMap((child) => collectIds(child))];
}

async function handleQuery() {
  await departmentStore.fetchList({
    pageIndex: 1,
    name: keyword.value.trim() || undefined,
  });
}

function resetQuery() {
  keyword.value = "";
  departmentStore.resetQuery();
  void departmentStore.fetchList();
}

function handlePageChange(pageIndex: number) {
  departmentStore.fetchList({ pageIndex });
}

function handlePageSizeChange(size: number) {
  departmentStore.fetchList({ pageSize: size, pageIndex: 1 });
}

function handleAdd(parent?: DepartmentNode) {
  currentDepartment.value = null;
  presetParentId.value = parent ? String(parent.id) : ROOT_PARENT_ID;
  parentOptions.value = departmentStore.buildParentOptions();
  formDialogOpen.value = true;
}

function handleEdit(item: DepartmentNode) {
  currentDepartment.value = item;
  presetParentId.value =
    item.parentId === null || item.parentId === undefined
      ? ROOT_PARENT_ID
      : String(item.parentId);
  parentOptions.value = departmentStore.buildParentOptions(item.id);
  formDialogOpen.value = true;
}

async function handleDelete(item: DepartmentNode) {
  const total = countNodes(item);
  const extra = total > 1 ? `将同时删除 ${total - 1} 个下级部门。` : "";
  const confirmDialog = overlay.create(ConfirmDialog, {
    destroyOnClose: true,
  });
  const confirmed = await confirmDialog.open({
    title: "删除部门",
    message: `确定要删除「${item.name}」吗？${extra}此操作不可恢复。`,
    confirmText: "删除",
  });
  if (!confirmed) {
    return;
  }

  const onlyOneOnPage =
    departmentStore.list.length === 1 && departmentStore.query.pageIndex > 1;

  try {
    await departmentStore.deleteDepartments(collectIds(item));
    toast.add({
      title: "删除成功",
      color: "success",
    });
    if (onlyOneOnPage) {
      await departmentStore.fetchList({
        pageIndex: departmentStore.query.pageIndex - 1,
      });
    }
  } catch (error: unknown) {
    toast.add({
      title: "删除失败",
      description: readApiError(error),
      color: "error",
    });
  }
}

defineExpose({
  handleAdd,
});
</script>

<template>
  <div class="flex flex-col h-full">
    <UCard class="shrink-0">
      <div class="flex flex-wrap gap-3">
        <UFormField label="部门名称">
          <UInput
            v-model="keyword"
            placeholder="请输入部门名称"
            class="w-[240px]"
            @blur="handleQuery"
            @keyup.enter="handleQuery"
          />
        </UFormField>

        <div class="flex items-end gap-2">
          <UButton
            v-if="hasPerm(permQuery)"
            color="primary"
            @click="handleQuery"
          >
            <UIcon
              name="i-heroicons-magnifying-glass-20-solid"
              class="mr-1"
            />
            查询
          </UButton>
          <UButton
            variant="outline"
            @click="resetQuery"
          >
            重置
          </UButton>
        </div>
      </div>
    </UCard>

    <UCard
      class="flex-1 min-h-0 mt-4"
      :ui="{
        root: 'flex flex-col min-h-0',
        body: 'flex-1 min-h-0 flex flex-col',
      }"
    >
      <div class="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
          部门列表
          <span class="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
            ({{ departmentStore.total }} 条记录)
          </span>
        </h2>
        <UButton
          v-if="hasPerm(permAdd)"
          color="primary"
          @click="handleAdd()"
        >
          <UIcon
            name="i-heroicons-plus-20-solid"
            class="mr-1"
          />
          新增部门
        </UButton>
      </div>

      <div class="min-h-0 flex-1 overflow-auto">
        <TableSkeleton
          v-if="departmentStore.loading && !departmentStore.list.length"
          :rows="Math.min(departmentStore.query.pageSize, 8)"
          :columns="columns.length"
        />
        <UTable
          v-else
          v-model:expanded="expanded"
          :loading="departmentStore.loading"
          loading-animation="elastic"
          :data="displayTree"
          :columns="columns"
          :get-row-id="getRowId"
          :get-sub-rows="getSubRows"
          :enable-sorting="false"
          empty="暂无部门"
          :ui="{
            base: 'border-separate border-spacing-0',
            tbody: '[&>tr]:last:[&>td]:border-b-0',
            tr: 'group hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors',
            td: 'empty:p-0 group-has-[td:not(:empty)]:border-b border-default',
          }"
        />
      </div>

      <div class="mt-4 flex shrink-0 flex-col items-center justify-between gap-3 sm:flex-row">
        <div class="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <span>每页显示</span>
          <USelect
            v-model="departmentStore.query.pageSize"
            :items="[10, 20, 50, 100]"
            variant="outline"
            size="sm"
            class="w-20"
            @update:model-value="handlePageSizeChange"
          />
          <span>条</span>
        </div>
        <UPagination
          v-model:page="departmentStore.query.pageIndex"
          :total="departmentStore.total"
          :items-per-page="departmentStore.query.pageSize"
          color="success"
          variant="outline"
          @update:page="handlePageChange"
        />
      </div>
    </UCard>

    <DepartmentFormDialog
      v-model:open="formDialogOpen"
      :department="currentDepartment"
      :parent-id="presetParentId"
      :parent-options="parentOptions"
    />
  </div>
</template>
