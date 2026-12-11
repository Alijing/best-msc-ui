<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { Role } from '~/stores/types/role'
import RoleFormDialog from './RoleFormDialog.vue'
import RoleMenuPermDialog from './RoleMenuPermDialog.vue'

const roleStore = useRoleStore()
const { hasPerm, refreshPerms } = usePermission()
const overlay = useOverlay()
const toast = useToast()

const permAdd = buildPermCode(PERM_KEY.ROLE, 'add')
const permModify = buildPermCode(PERM_KEY.ROLE, 'modify')
const permDelete = buildPermCode(PERM_KEY.ROLE, 'delete')
const permQuery = buildPermCode(PERM_KEY.ROLE, 'query')

// 表格列定义
const columns = computed<TableColumn<Role>[]>(() => [
  { accessorKey: 'name', header: '角色名称' },
  { accessorKey: 'code', header: '角色编码' },
  {
    accessorKey: 'status',
    header: '状态',
    cell: ({ row }: any) => {
      const status = row.getValue('status')
      const UBadge = resolveComponent('UBadge')

      return h(
        UBadge,
        {
          color: status === '启用' ? 'success' : 'error',
          variant: 'soft'
        },
        () => status
      )
    }
  },
  {
    accessorKey: 'remark',
    header: '备注',
    cell: ({ row }: any) => {
      const remark = row.getValue('remark') as string
      if (!remark) return '-'

      const UTooltip = resolveComponent('UTooltip')
      return h(
        UTooltip,
        {
          text: remark
        },
        () =>
          h(
            'div',
            {
              style: {
                cursor: 'pointer',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '200px'
              }
            },
            remark
          )
      )
    }
  },
  {
    accessorKey: 'createTime',
    header: '创建时间'
  },
  {
    accessorKey: 'actions',
    header: '操作',
    enableSorting: false,
    meta: {
      class: {
        th: 'w-56 text-center',
        td: 'w-56 text-center'
      }
    },
    cell: ({ row }: any) => {
      const role = row.original as Role
      const buttons = []
      if (hasPerm(permModify)) {
        buttons.push(
          h(
            resolveComponent('UButton'),
            {
              variant: 'ghost',
              size: 'xs',
              color: 'primary',
              onClick: () => handleMenuPerm(role)
            },
            () => [h(resolveComponent('UIcon'), { name: 'i-heroicons-key-20-solid' }), ' 权限']
          ),
          h(
            resolveComponent('UButton'),
            {
              variant: 'ghost',
              size: 'xs',
              color: 'success',
              onClick: () => handleEdit(role)
            },
            () => [
              h(resolveComponent('UIcon'), { name: 'i-heroicons-pencil-square-20-solid' }),
              ' 编辑'
            ]
          )
        )
      }
      if (hasPerm(permDelete)) {
        buttons.push(
          h(
            resolveComponent('UButton'),
            {
              variant: 'ghost',
              size: 'xs',
              color: 'error',
              onClick: () => handleDelete(role)
            },
            () => [h(resolveComponent('UIcon'), { name: 'i-heroicons-trash-20-solid' }), ' 删除']
          )
        )
      }
      return h('div', { class: 'flex gap-1 justify-center flex-wrap' }, buttons)
    }
  }
])

// 查询条件
const queryForm = ref({
  name: '',
  code: '',
  status: undefined as number | undefined
})

const formDialogOpen = ref(false)
const currentRoleId = ref<string | number | null>(null)
const menuPermOpen = ref(false)
const menuPermRole = ref<Role | null>(null)

// 加载列表
onMounted(async () => {
  await fetchList()
})

// 获取列表
async function fetchList() {
  await roleStore.fetchList({
    pageIndex: 1,
    name: queryForm.value.name || undefined,
    code: queryForm.value.code || undefined,
    status: queryForm.value.status
  })
}

// 分页变化
function handlePageChange(pageIndex: number) {
  roleStore.fetchList({ pageIndex })
}

// 页面大小变化
function handlePageSizeChange(size: number) {
  roleStore.fetchList({ pageSize: size, pageIndex: 1 })
}

// 查询
function handleQuery() {
  fetchList()
}

// 重置查询
function resetQuery() {
  queryForm.value.name = ''
  queryForm.value.code = ''
  queryForm.value.status = undefined
  roleStore.resetQuery()
  fetchList()
}

// 打开新增对话框
function handleAdd() {
  currentRoleId.value = null
  formDialogOpen.value = true
}

// 打开编辑对话框
function handleEdit(role: Role) {
  currentRoleId.value = role.id
  formDialogOpen.value = true
}

// 打开菜单权限对话框
function handleMenuPerm(role: Role) {
  menuPermRole.value = role
  menuPermOpen.value = true
}

// 删除确认
async function handleDelete(role: Role) {
  // 每次都创建新的对话框实例
  const confirmDialog = overlay.create(ConfirmDialog, {
    destroyOnClose: true
  })

  const confirmed = await confirmDialog.open({
    title: '删除角色',
    message: `确定要删除角色【${role.name}】吗？此操作不可恢复。`,
    confirmText: '删除'
  })

  if (confirmed) {
    try {
      await roleStore.deleteRole([role.id])
      toast.add({
        title: '删除成功',
        color: 'success'
      })
      // 如果当前页只有一条数据且不是第一页，返回上一页
      if (roleStore.list.length === 1 && roleStore.query.pageIndex > 1) {
        await roleStore.fetchList({ pageIndex: roleStore.query.pageIndex - 1 })
      } else {
        await roleStore.fetchList()
      }
    } catch {
      toast.add({
        title: '删除失败',
        description: '请重试',
        color: 'error'
      })
    }
  }
}

// 表单提交成功
function handleFormSuccess() {
  fetchList()
}

/** 角色菜单授权变更后刷新当前登录态 perms（不必重登） */
async function handleMenuPermSuccess() {
  try {
    await refreshPerms()
  } catch (error) {
    console.warn('[RoleList] 刷新权限失败，请手动刷新页面', error)
  }
}
</script>

<template>
  <div class="flex flex-col h-full">
    <UCard class="shrink-0">
      <div class="flex flex-wrap gap-3">
        <UFormField label="角色名称">
          <UInput
            v-model="queryForm.name"
            placeholder="请输入角色名称"
            class="w-[200px]"
            @blur="handleQuery"
            @keyup.enter="handleQuery"
          />
        </UFormField>

        <UFormField label="角色编码">
          <UInput
            v-model="queryForm.code"
            placeholder="请输入角色编码"
            class="w-[200px]"
            @blur="handleQuery"
            @keyup.enter="handleQuery"
          />
        </UFormField>

        <UFormField label="状态">
          <USelect
            v-model="queryForm.status"
            :items="[
              { label: '全部', value: undefined },
              { label: '启用', value: 1 },
              { label: '禁用', value: 0 },
            ]"
            placeholder="请选择状态"
            class="w-[150px]"
            @update:model-value="handleQuery"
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

    <UCard class="flex-1 min-h-0 mt-4 flex flex-col">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-semibold text-gray-900 dark:text-white">
          角色列表
          <span class="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
            ({{ roleStore.total }} 条记录)
          </span>
        </h2>
        <UButton
          v-if="hasPerm(permAdd)"
          color="primary"
          @click="handleAdd"
        >
          <UIcon
            name="i-heroicons-plus-20-solid"
            class="mr-1"
          />
          新增角色
        </UButton>
      </div>

      <div class="flex flex-col">
        <TableSkeleton
          v-if="roleStore.loading && !roleStore.list.length"
          :rows="Math.min(roleStore.query.pageSize, 8)"
          :columns="columns.length"
        />
        <UTable
          v-else
          :loading="roleStore.loading"
          loading-animation="elastic"
          :columns="columns"
          :data="roleStore.list || []"
          :virtualize="listTableVirtualize"
          class="flex-1 min-h-0"
          :ui="{
            root: listTableRootClass,
            tr: 'odd:bg-gray-50/80 dark:odd:bg-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors',
          }"
        />
      </div>

      <div class="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <span>每页显示</span>
          <USelect
            v-model="roleStore.query.pageSize"
            :items="[10, 20, 50, 100]"
            variant="outline"
            size="sm"
            class="w-20"
            @update:model-value="handlePageSizeChange"
          />
          <span>条</span>
        </div>
        <UPagination
          v-model:page="roleStore.query.pageIndex"
          :total="roleStore.total"
          :items-per-page="roleStore.query.pageSize"
          color="success"
          variant="outline"
          @update:page="handlePageChange"
        />
      </div>
    </UCard>

    <RoleFormDialog
      v-model:open="formDialogOpen"
      :role-id="currentRoleId"
      @success="handleFormSuccess"
    />

    <RoleMenuPermDialog
      v-model:open="menuPermOpen"
      :role="menuPermRole"
      @success="handleMenuPermSuccess"
    />
  </div>
</template>
