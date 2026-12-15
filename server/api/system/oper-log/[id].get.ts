/**
 * 获取操作日志详情
 */
import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'
import type { OperLog } from '~/stores/types/oper-log'

export default defineApiEventHandler({
  handler: async (event) => {
    const id = event.context.params?.id

    return await serverApiFetch<ApiResponse<OperLog>>(
      event,
      `/sys/oper-log/info/${id}`,
      { method: 'GET' },
      true
    )
  }
})
