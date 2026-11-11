---
status: implemented
priority: P0
module: department
---

## 部门管理

> **模块状态**: 已实现。路由 `pages/system/department`。BFF 转发后端 `DepartmentController`（`/sys/department`）。侧栏要能打开本页时，菜单路径配置为 `/system/department`。

### 部门树列表

树表展示部门名称、状态、备注、创建时间。根节点分页；无名称条件时后端按 `parentId = -1` 取根并递归挂载子节点。

- 查询：按部门名称模糊匹配。本地也可对当前页树再过滤
- 分页：根节点分页，每页 10/20/50/100
- 状态：`0` 启用，`1` 禁用
- 列表：`GET /api/system/department` → `POST /sys/department/list`
- 简单树（下拉）：`GET /api/system/department/simple` → `GET /sys/department/simple/list`（用户管理等复用）

雪花 ID 按字符串传递。根部门上级约定为 `-1`。

### 新增 / 编辑

弹窗表单：上级部门、名称、状态、备注。

- 新增根部门：上级为「无（根部门）」即 `-1`
- 新增下级：从行操作「下级」打开，上级预填为当前节点
- 编辑：回显现有数据；上级选项排除自身及子孙，避免成环
- 新增：`POST /api/system/department` → `POST /sys/department/update`
- 更新：`PUT /api/system/department` → `POST /sys/department/update`

变更成功后刷新列表，并失效用户管理侧的部门下拉缓存。

### 删除

二次确认后删除。有下级时提示将一并删除，前端收集自身及全部子孙 ID 提交。

- `DELETE /api/system/department`，body `{ ids }` → `POST /sys/department/del`

### 主要路径

| 类型 | 路径 |
|------|------|
| 页面 | `pages/system/department/index.vue` |
| 组件 | `modules/components/system/department/DepartmentTree.vue`、`DepartmentFormDialog.vue` |
| Store | `stores/department.store.ts`、`stores/types/department.d.ts` |
| API | `server/api/system/department/*` |
