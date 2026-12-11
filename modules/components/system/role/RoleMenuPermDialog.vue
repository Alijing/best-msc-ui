<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { ExpandedState } from '@tanstack/vue-table'
import type { TableColumn } from '@nuxt/ui'
import type {
  Role,
  RoleMenuPermPayload,
  RoleMenuTreeNode,
  RolePermOption
} from '~/stores/types/role'
import type { MenuType } from '~/stores/types/menu'
import { isMenuDirectory, MENU_TYPE } from '~/utils/menu'

interface LocalMenuNode {
  id: string
  parentId: string | null
  name: string
  type?: MenuType | null
  checked: boolean
  /** 该菜单可勾选的操作候选（来自菜单配置） */
  availablePermissions: string[]
  /** 已勾选回显 */
  permissions: string[]
  children: LocalMenuNode[]
}

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  role: Role | null
}>()

const emit = defineEmits<{
  (e: 'success'): void
}>()

const roleStore = useRoleStore()
const toast = useToast()

const loading = ref(false)
const saving = ref(false)
const keyword = ref('')
const tree = ref<LocalMenuNode[]>([])
const permOptions = ref<RolePermOption[]>([])
const expanded = ref<ExpandedState>(true)
/** 嵌套字段变更时强制表格重算 */
const revision = ref(0)

const UBadge = resolveComponent('UBadge')
const UButton = resolveComponent('UButton')
const UCheckbox = resolveComponent('UCheckbox')

const title = computed(() =>
  props.role ? `菜单权限 — ${props.role.name}` : '菜单权限'
)

const displayTree = computed(() => {
  void revision.value
  return filterTree(tree.value, keyword.value.trim())
})

function bump() {
  revision.value += 1
}

function isDirectory(node: LocalMenuNode) {
  return isMenuDirectory(node.type, node.children)
}

const nodeMap = computed(() => {
  const map = new Map<string, LocalMenuNode>()
  walk(tree.value, (node) => {
    map.set(node.id, node)
  })
  return map
})

const parentMap = computed(() => {
  const map = new Map<string, string | null>()
  walk(tree.value, (node, parent) => {
    map.set(node.id, parent?.id ?? null)
  })
  return map
})

const columns: TableColumn<LocalMenuNode>[] = [
  {
    accessorKey: 'name',
    header: '菜单',
    cell: ({ row }) => {
      const node = row.original
      const directory = isDirectory(node)
      const state = menuCheckState(node)
      return h(
        'div',
        {
          class: 'flex items-center gap-2 min-w-0',
          style: { paddingLeft: `${row.depth * 1.25}rem` }
        },
        [
          h(UButton, {
            color: 'neutral',
            variant: 'ghost',
            size: 'xs',
            icon: row.getIsExpanded() ? 'i-lucide-minus' : 'i-lucide-plus',
            class: row.getCanExpand() ? '' : 'invisible',
            ui: {
              base: 'p-0 rounded-sm',
              leadingIcon: 'size-4'
            },
            onClick: row.getToggleExpandedHandler()
          }),
          h(UCheckbox, {
            modelValue: state,
            'aria-label': `授权${directory ? '目录' : '菜单'} ${node.name}`,
            'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
              toggleMenu(node.id, value === true)
            }
          }),
          h('span', { class: 'truncate font-medium' }, node.name),
          directory
            ? h(UBadge, { color: 'neutral', variant: 'subtle', size: 'sm' }, () => '目录')
            : null
        ]
      )
    }
  },
  {
    id: 'permissions',
    header: '操作权限',
    cell: ({ row }) => {
      const node = row.original
      if (isDirectory(node)) {
        return renderDirectoryPerms(node)
      }
      const options = resolveNodePermOptions(node)
      if (!options.length) {
        return h('span', { class: 'text-xs text-muted' }, '未配置按钮权限')
      }
      return h(
        'div',
        { class: 'flex flex-wrap gap-x-3 gap-y-1 py-1' },
        options.map((opt) =>
          h(UCheckbox, {
            modelValue: node.permissions.includes(opt.value),
            label: opt.label,
            disabled: !node.checked,
            'aria-label': `${node.name}-${opt.label}`,
            'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
              toggleLeafPerm(node.id, opt.value, value === true)
            }
          })
        )
      )
    }
  }
]

function renderDirectoryPerms(node: LocalMenuNode) {
  const leaves = collectLeaves(node)
  if (!leaves.length) {
    return h('span', { class: 'text-xs text-muted' }, '无下级菜单')
  }
  const options = resolveDirectoryPermOptions(node)
  if (!options.length) {
    return h('span', { class: 'text-xs text-muted' }, '下级未配置按钮权限')
  }
  return h('div', { class: 'flex flex-col gap-1 py-1' }, [
    h('div', { class: 'flex flex-wrap gap-x-3 gap-y-1' },
      options.map((opt) =>
        h(UCheckbox, {
          modelValue: directoryPermState(node, opt.value),
          label: opt.label,
          'aria-label': `批量 ${node.name}-${opt.label}`,
          'onUpdate:modelValue': (value: boolean | 'indeterminate') => {
            toggleDirectoryPerm(node.id, opt.value, value === true)
          }
        })
      )
    ),
    h('span', { class: 'text-xs text-muted' }, '勾选后仅同步到声明了该操作的下级菜单')
  ])
}

/** 按节点 availablePermissions 生成带标签的选项 */
function resolveNodePermOptions(node: LocalMenuNode): RolePermOption[] {
  return node.availablePermissions
    .map((value) => {
      const hit = permOptions.value.find((opt) => opt.value === value)
      return hit ?? { label: value, value }
    })
}

/** 目录批量候选：下级叶子 availablePermissions 的并集 */
function resolveDirectoryPermOptions(node: LocalMenuNode): RolePermOption[] {
  const values = new Set<string>()
  for (const leaf of collectLeaves(node)) {
    for (const value of leaf.availablePermissions) {
      values.add(value)
    }
  }
  return [...values].map((value) => {
    const hit = permOptions.value.find((opt) => opt.value === value)
    return hit ?? { label: value, value }
  })
}

watch(open, async (visible) => {
  if (!visible) {
    tree.value = []
    keyword.value = ''
    return
  }
  if (!props.role?.id) return
  await loadData()
})

async function loadData() {
  if (!props.role?.id) return
  loading.value = true
  try {
    const [menuTree, options] = await Promise.all([
      roleStore.fetchMenuPerm(props.role.id),
      roleStore.fetchPermOptions()
    ])
    permOptions.value = options
    tree.value = toLocalTree(menuTree)
    expanded.value = true
  } catch (error: any) {
    toast.add({
      title: '加载失败',
      description: error?.message || '无法加载菜单权限',
      color: 'error'
    })
    tree.value = []
  } finally {
    loading.value = false
  }
}

function toLocalTree(nodes: RoleMenuTreeNode[] | null | undefined): LocalMenuNode[] {
  if (!nodes?.length) return []
  return nodes.map((node) => {
    const children = toLocalTree(node.children)
    const type =
      node.type === MENU_TYPE.DIRECTORY || node.type === MENU_TYPE.MENU
        ? node.type
        : undefined
    const directory = isMenuDirectory(type, children)
    const availablePermissions = directory
      ? []
      : normalizePermissionList(node.availablePermissions)
    const selected = directory
      ? []
      : normalizePermissionList(node.permissions).filter((item) =>
          availablePermissions.length
            ? availablePermissions.includes(item)
            : true,
        )
    return {
      id: String(node.id),
      parentId: node.parentId == null ? null : String(node.parentId),
      name: node.name,
      type,
      checked: Boolean(node.checked),
      availablePermissions,
      permissions: selected,
      children
    }
  })
}

function filterTree(nodes: LocalMenuNode[], q: string): LocalMenuNode[] {
  if (!q) return nodes
  const lower = q.toLowerCase()
  const walkFilter = (list: LocalMenuNode[]): LocalMenuNode[] => {
    const result: LocalMenuNode[] = []
    for (const node of list) {
      const children = walkFilter(node.children)
      if (node.name.toLowerCase().includes(lower) || children.length) {
        const view = Object.create(node) as LocalMenuNode
        view.children = children
        result.push(view)
      }
    }
    return result
  }
  return walkFilter(nodes)
}

function walk(
  nodes: LocalMenuNode[],
  fn: (node: LocalMenuNode, parent: LocalMenuNode | null) => void,
  parent: LocalMenuNode | null = null
) {
  for (const node of nodes) {
    fn(node, parent)
    if (node.children.length) walk(node.children, fn, node)
  }
}

function collectLeaves(node: LocalMenuNode): LocalMenuNode[] {
  const leaves: LocalMenuNode[] = []
  const visit = (n: LocalMenuNode) => {
    if (!isDirectory(n)) {
      leaves.push(n)
      return
    }
    for (const child of n.children) visit(child)
  }
  for (const child of node.children) visit(child)
  return leaves
}

function menuCheckState(node: LocalMenuNode): boolean | 'indeterminate' {
  if (!isDirectory(node)) return node.checked
  const allDesc = everyDescendant(node, (n) => n.checked)
  const someDesc = someDescendant(node, (n) => n.checked)
  if (node.checked && allDesc) return true
  if (!node.checked && !someDesc) return false
  return 'indeterminate'
}

function everyDescendant(node: LocalMenuNode, pred: (n: LocalMenuNode) => boolean): boolean {
  for (const child of node.children) {
    if (!pred(child) || !everyDescendant(child, pred)) return false
  }
  return true
}

function someDescendant(node: LocalMenuNode, pred: (n: LocalMenuNode) => boolean): boolean {
  for (const child of node.children) {
    if (pred(child) || someDescendant(child, pred)) return true
  }
  return false
}

function directoryPermState(
  node: LocalMenuNode,
  value: string
): boolean | 'indeterminate' {
  // 只统计声明了该操作的已勾选叶子
  const leaves = collectLeaves(node).filter(
    (l) => l.checked && l.availablePermissions.includes(value),
  )
  if (!leaves.length) return false
  const hit = leaves.filter((l) => l.permissions.includes(value)).length
  if (hit === 0) return false
  if (hit === leaves.length) return true
  return 'indeterminate'
}

function setSubtree(node: LocalMenuNode, checked: boolean) {
  node.checked = checked
  if (!checked || isDirectory(node)) {
    node.permissions = []
  }
  for (const child of node.children) {
    setSubtree(child, checked)
  }
}

function ensureAncestors(id: string) {
  let parentId = parentMap.value.get(id) ?? null
  while (parentId) {
    const parent = nodeMap.value.get(parentId)
    if (!parent) break
    parent.checked = true
    parent.permissions = []
    parentId = parentMap.value.get(parentId) ?? null
  }
}

function syncAncestorState(id: string) {
  let parentId = parentMap.value.get(id) ?? null
  while (parentId) {
    const parent = nodeMap.value.get(parentId)
    if (!parent) break
    const anyChild = parent.children.some(
      (c) => c.checked || someDescendant(c, (n) => n.checked)
    )
    if (!anyChild) {
      parent.checked = false
      parent.permissions = []
    }
    parentId = parentMap.value.get(parentId) ?? null
  }
}

function toggleMenu(id: string, checked: boolean) {
  const node = nodeMap.value.get(id)
  if (!node) return
  setSubtree(node, checked)
  if (checked) {
    ensureAncestors(id)
  } else {
    syncAncestorState(id)
  }
  bump()
}

function toggleLeafPerm(id: string, value: string, on: boolean) {
  const node = nodeMap.value.get(id)
  if (!node || isDirectory(node)) return
  if (!node.availablePermissions.includes(value)) return
  if (on) {
    if (!node.checked) {
      node.checked = true
      ensureAncestors(id)
    }
    if (!node.permissions.includes(value)) {
      node.permissions = [...node.permissions, value]
    }
  } else {
    node.permissions = node.permissions.filter((p) => p !== value)
  }
  bump()
}

/** 目录上的操作权限：仅同步到声明了该操作的下级叶子 */
function toggleDirectoryPerm(id: string, value: string, on: boolean) {
  const node = nodeMap.value.get(id)
  if (!node || !isDirectory(node)) return

  if (on) {
    node.checked = true
    node.permissions = []
    ensureAncestors(id)
  }

  const leaves = collectLeaves(node).filter((leaf) =>
    leaf.availablePermissions.includes(value),
  )
  for (const leaf of leaves) {
    if (on) {
      leaf.checked = true
      if (!leaf.permissions.includes(value)) {
        leaf.permissions = [...leaf.permissions, value]
      }
    } else if (leaf.checked) {
      leaf.permissions = leaf.permissions.filter((p) => p !== value)
    }
  }

  if (!on) {
    syncAncestorState(id)
  }
  bump()
}

function checkAll(checked: boolean) {
  for (const root of tree.value) {
    setSubtree(root, checked)
  }
  bump()
}

function expandAll() {
  expanded.value = true
}

function collapseAll() {
  expanded.value = {}
}

function buildPayload(): RoleMenuPermPayload[] {
  const payload: RoleMenuPermPayload[] = []
  walk(tree.value, (node) => {
    if (!node.checked) return
    payload.push({
      menuId: node.id,
      permission: isDirectory(node)
        ? []
        : (node.permissions.length ? [...node.permissions] : [])
    })
  })
  return payload
}

async function handleSave() {
  if (!props.role?.id || saving.value) return
  saving.value = true
  try {
    const response = await roleStore.assignMenuPerm(props.role.id, buildPayload())
    if (response.code !== 200) {
      toast.add({
        title: '保存失败',
        description: response.msg || '请重试',
        color: 'error'
      })
      return
    }
    toast.add({
      title: '保存成功',
      description: `已更新角色【${props.role.name}】的菜单权限`,
      color: 'success'
    })
    emit('success')
    await nextTick()
    open.value = false
  } catch (error: any) {
    toast.add({
      title: '保存失败',
      description: error?.message || '请重试',
      color: 'error'
    })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :dismissible="false"
    :ui="{
      content: 'w-full max-w-4xl',
      body: 'p-0 sm:p-0',
      footer: 'justify-end'
    }"
  >
    <template #body>
      <div class="flex flex-col gap-3 p-4 sm:p-5">
        <div class="flex flex-wrap items-center gap-2 justify-between">
          <UInput
            v-model="keyword"
            placeholder="搜索菜单名称..."
            icon="i-heroicons-magnifying-glass"
            class="w-full sm:w-64"
            :ui="{ trailing: 'pe-1' }"
          >
            <template
              v-if="keyword"
              #trailing
            >
              <UButton
                color="neutral"
                variant="link"
                size="sm"
                icon="i-lucide-circle-x"
                aria-label="清空搜索"
                @click="keyword = ''"
              />
            </template>
          </UInput>

          <div class="flex flex-wrap gap-2">
            <UButton
              size="xs"
              variant="soft"
              color="neutral"
              @click="checkAll(true)"
            >
              全选菜单
            </UButton>
            <UButton
              size="xs"
              variant="soft"
              color="neutral"
              @click="checkAll(false)"
            >
              清空
            </UButton>
            <UButton
              size="xs"
              variant="ghost"
              color="neutral"
              @click="expandAll"
            >
              展开
            </UButton>
            <UButton
              size="xs"
              variant="ghost"
              color="neutral"
              @click="collapseAll"
            >
              折叠
            </UButton>
          </div>
        </div>

        <p class="text-sm text-muted">
          目录只控制侧栏可见；目录上勾选操作权限会同步到已声明该操作的下级菜单。菜单候选取自菜单配置；仅勾选菜单表示仅可见。
        </p>

        <div class="relative min-h-[320px] max-h-[60vh] overflow-auto rounded-md border border-default">
          <TableSkeleton
            v-if="loading"
            class="absolute inset-0 z-10 bg-default px-3 py-2"
            :columns="2"
            :rows="8"
          />
          <UTable
            v-else
            v-model:expanded="expanded"
            :data="displayTree"
            :columns="columns"
            :get-row-id="(row: LocalMenuNode) => row.id"
            :get-sub-rows="(row: LocalMenuNode) => row.children"
            class="min-w-full"
            :ui="{
              base: 'border-separate border-spacing-0',
              thead: 'sticky top-0 z-[1] bg-default',
              tbody: '[&>tr]:last:[&>td]:border-b-0',
              tr: 'hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors',
              td: 'empty:p-0 border-b border-default align-middle'
            }"
          />
          <div
            v-if="!loading && !displayTree.length"
            class="flex items-center justify-center py-16 text-sm text-muted"
          >
            <UIcon
              name="i-heroicons-inbox"
              class="mr-2 size-5"
            />
            暂无菜单数据
          </div>
        </div>
      </div>
    </template>

    <template #footer="{ close }">
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="saving"
        @click="close"
      >
        取消
      </UButton>
      <UButton
        color="primary"
        :loading="saving"
        :disabled="loading || !role"
        @click="handleSave"
      >
        保存
      </UButton>
    </template>
  </UModal>
</template>
