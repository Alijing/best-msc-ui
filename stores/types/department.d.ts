/**
 * 部门管理类型，对齐后端 Department / DepartmentNode / DepartmentQuery
 */

export interface DepartmentNode {
  id: number | string
  parentId?: number | string | null
  parentName?: string | null
  name: string
  status?: number
  remarks?: string | null
  creatorId?: number | string | null
  createTime?: string | null
  reviserId?: number | string | null
  revisionTime?: string | null
  children?: DepartmentNode[]
}

export interface DepartmentQuery {
  pageIndex: number
  pageSize: number
  name?: string
  parentId?: number | string
}

export interface DepartmentRequest {
  id?: number | string
  parentId: number | string
  name: string
  status: number
  remarks?: string
}

export interface DepartmentOption {
  label: string
  value: string
}
