/**
 * 仪表盘概览统计
 * GET /api/dashboard/overview → 后端 GET /dashboard/overview
 */
import { defineApiEventHandler } from '~/server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse } from '~/types/api'
import type { DashboardOverviewData } from '~/types/dashboard'

export default defineApiEventHandler({
  handler: async (event) => {
    return await serverApiFetch<ApiResponse<DashboardOverviewData>>(
      event,
      '/dashboard/overview',
      {
        method: 'GET',
      },
    )
  },
})
