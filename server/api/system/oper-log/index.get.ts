/**
 * 分页查询操作日志
 */
import { z } from 'zod'
import { defineApiEventHandler } from '#server/utils/defineApiEventHandler'
import { serverApiFetch } from '~/utils/api'
import type { ApiResponse, ListResponse } from '~/types/api'
import type { OperLog } from '~/stores/types/oper-log'

const querySchema = z.object({
  pageIndex: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  module: z.string().optional(),
  title: z.string().optional(),
  businessType: z.coerce.number().int().min(0).max(6).optional(),
  operName: z.string().optional(),
  status: z.coerce.number().int().min(0).max(1).optional(),
  operIp: z.string().optional(),
  beginTime: z.string().optional(),
  endTime: z.string().optional()
})

export default defineApiEventHandler({
  validation: querySchema,
  handler: async (event, payload) => {
    const {
      pageIndex,
      pageSize,
      module,
      title,
      businessType,
      operName,
      status,
      operIp,
      beginTime,
      endTime
    } = payload

    // 组装后端查询参数
    const queryParams: Record<string, string | number> = {
      pageIndex,
      pageSize
    }
    if (module) queryParams.module = module
    if (title) queryParams.title = title
    if (businessType !== undefined) queryParams.businessType = businessType
    if (operName) queryParams.operName = operName
    if (status !== undefined) queryParams.status = status
    if (operIp) queryParams.operIp = operIp
    if (beginTime) queryParams.beginTime = beginTime
    if (endTime) queryParams.endTime = endTime

    return await serverApiFetch<ApiResponse<ListResponse<OperLog>>>(
      event,
      '/sys/oper-log/list',
      {
        method: 'GET',
        query: queryParams
      },
      true
    )
  }
})
