/**
 * 更新兴趣视频状态（下载时标记，仅传 id）
 * PUT /api/video/taste/status/:id → 后端 PUT /video/taste/status/{id}
 */
import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'

export default defineApiEventHandler({
  handler: async (event) => {
    const id = event.context.params?.id
    if (!id) {
      return {
        code: 400,
        data: null,
        msg: '缺少视频ID',
      }
    }

    return await serverApiFetch<ApiResponse<boolean>>(
      event,
      `/video/taste/status/${id}`,
      {
        method: 'PUT',
      },
    )
  },
})
