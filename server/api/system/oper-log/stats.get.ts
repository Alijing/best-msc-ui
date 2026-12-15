/**
 * 操作日志统计概览
 */
import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'
import type { OperLogStats } from '~/stores/types/oper-log'

export default defineApiEventHandler({
  handler: async (event) => {
    return await serverApiFetch<ApiResponse<OperLogStats>>(
      event,
      '/sys/oper-log/stats',
      { method: 'GET' },
      true
    )
  }
})
