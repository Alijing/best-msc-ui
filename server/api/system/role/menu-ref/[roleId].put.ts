/**
 * 给角色设置菜单及操作权限（全量覆盖）
 * 后端 PUT /sys/role/menu/ref/{roleId}
 *
 * BFF 使用 { items: [...] } 包装，避免数组 body 被 defineApiEventHandler 展开成对象。
 */
import { createError } from 'h3'
import { z } from 'zod'
import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'

const bodySchema = z.object({
  items: z.array(
    z.object({
      menuId: z.union([z.string(), z.number()]),
      permission: z.array(z.string()).nullable().optional()
    })
  )
})

export default defineApiEventHandler({
  validation: bodySchema,
  handler: async (event, payload) => {
    const roleId = getRouterParam(event, 'roleId')
    if (!roleId || !/^\d+$/.test(roleId)) {
      throw createError({ statusCode: 422, message: '角色 id 无效' })
    }

    return await serverApiFetch<ApiResponse<boolean>>(
      event,
      `/sys/role/menu/ref/${roleId}`,
      {
        method: 'PUT',
        body: payload.items
      },
      true
    )
  }
})
