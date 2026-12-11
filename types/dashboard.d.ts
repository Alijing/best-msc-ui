/**
 * 仪表盘单项指标（存量 + 周环比）
 */
export interface DashboardMetric {
  /** 当前存量总数 */
  total: number | null
  /** 本周新增数量 */
  weekNew: number | null
  /** 相对上周新增的环比百分比；上周为 0 且本周有新增时为 null */
  wowPercent: number | null
  /** 指标是否可用；访问量等暂无数据源时为 false */
  available: boolean
}

/**
 * 仪表盘概览：演员 / 作品 / 小说 / 访问量
 */
export interface DashboardOverviewData {
  performer: DashboardMetric
  video: DashboardMetric
  novel: DashboardMetric
  visit: DashboardMetric
}
