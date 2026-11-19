/**
 * 查询角色菜单权限树
 * 后端 GET /sys/role/menu/ref/{roleId}
 */
import { createError } from 'h3'
import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'
import type { RoleMenuTreeNode } from '~/stores/types/role'

export default defineApiEventHandler({
  handler: async (event) => {
    const roleId = getRouterParam(event, 'roleId')
    if (!roleId || !/^\d+$/.test(roleId)) {
      throw createError({ statusCode: 422, message: '角色 id 无效' })
    }

    return await serverApiFetch<ApiResponse<RoleMenuTreeNode[]>>(
      event,
      `/sys/role/menu/ref/${roleId}`,
      { method: 'GET' },
      true
    )
  }
})
