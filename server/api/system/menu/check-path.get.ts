import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'
import { z } from 'zod'

const querySchema = z.object({
  path: z.string().min(1, '路径不能为空'),
  excludeId: z.union([z.coerce.number(), z.string()]).optional(),
})

type PathCheckResult = {
  available: boolean
  message: string
}

export default defineApiEventHandler({
  validation: querySchema,
  handler: async (event, payload) => {
    return await serverApiFetch<ApiResponse<PathCheckResult>>(
      event,
      '/sys/menu/path/check',
      {
        method: 'GET',
        query: {
          path: payload.path,
          excludeId: payload.excludeId,
        },
      },
      true,
    )
  },
})
