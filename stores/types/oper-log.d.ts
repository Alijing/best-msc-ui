/**
 * 操作日志相关类型定义
 */

/** 业务类型：0其它 1新增 2修改 3删除 4查询 5导出 6导入 */
export type OperLogBusinessType = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** 操作状态：0成功 1失败 */
export type OperLogStatus = 0 | 1

/**
 * 操作日志列表/详情模型
 * 列表接口不含 requestParam、jsonResult
 */
export interface OperLog {
  id: string | number
  module?: string
  title?: string
  businessType?: OperLogBusinessType | number
  method?: string
  requestMethod?: string
  operUrl?: string
  operName?: string
  userId?: string | number
  operIp?: string
  requestParam?: string
  jsonResult?: string
  status?: OperLogStatus | number
  errorMsg?: string
  costTime?: number
  operTime?: string
}

/**
 * 操作日志分页筛选
 * beginTime / endTime 格式：yyyy-MM-dd HH:mm:ss
 */
export interface OperLogQuery {
  pageIndex: number
  pageSize: number
  module?: string
  title?: string
  businessType?: OperLogBusinessType | number
  operName?: string
  status?: OperLogStatus | number
  operIp?: string
  beginTime?: string
  endTime?: string
}

/** 名称-数量统计项 */
export interface OperLogNameCount {
  name: string
  count: number
}

/** 操作日志统计概览 */
export interface OperLogStats {
  total: number
  successCount: number
  failCount: number
  avgCostTime: number
  recentFailCount: number
  riskCount: number
  businessTypeStats?: OperLogNameCount[]
  moduleStats?: OperLogNameCount[]
}
