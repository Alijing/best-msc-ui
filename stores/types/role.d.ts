/**
 * 角色管理相关类型定义
 */

/**
 * 角色数据模型
 */
export interface Role {
  id: string | number
  name: string
  code: string
  status: 0 | 1
  remark?: string
  createTime: string
}

/**
 * 角色查询参数
 */
export interface RoleQuery {
  pageIndex: number
  pageSize: number
  name?: string
  code?: string
  status?: 0 | 1
}

/**
 * 角色创建/更新请求
 */
export interface RoleRequest {
  id?: string | number
  name: string
  code: string
  status: 0 | 1
  remark?: string
}

/**
 * 角色菜单权限树节点（GET /sys/role/menu/ref/{roleId}）
 * type：1 目录，2 菜单（与菜单管理一致）
 */
export interface RoleMenuTreeNode {
  id: string | number
  parentId?: string | number | null
  name: string
  /** 1 目录，2 菜单 */
  type?: 1 | 2 | null
  checked: boolean
  /** 可勾选候选，来自菜单配置的 permission */
  availablePermissions?: string[] | null
  /** 已选操作权限，如 ["query","add"]；仅菜单可见时为空数组；目录应为空 */
  permissions: string[]
  children?: RoleMenuTreeNode[] | null
}

/**
 * 提交角色菜单权限（PUT /sys/role/menu/ref/{roleId}）
 * permission 为空/省略表示仅菜单可见
 */
export interface RoleMenuPermPayload {
  menuId: string | number
  permission?: string[] | null
}

/**
 * 操作权限选项（字典项或本地兜底）
 */
export interface RolePermOption {
  label: string
  value: string
}
