/**
 * 操作日志 Store
 */
import { defineStore } from "pinia";
import type { ApiResponse, ListResponse } from "~/types/api";
import type {
  OperLog,
  OperLogQuery,
  OperLogStats,
} from "~/stores/types/oper-log";

export interface OperLogState {
  list: OperLog[];
  total: number;
  loading: boolean;
  statsLoading: boolean;
  query: OperLogQuery;
  stats: OperLogStats | null;
}

const EMPTY_STATS: OperLogStats = {
  total: 0,
  successCount: 0,
  failCount: 0,
  avgCostTime: 0,
  recentFailCount: 0,
  riskCount: 0,
  businessTypeStats: [],
  moduleStats: [],
};

export const useOperLogStore = defineStore("oper-log", () => {
  //========================================响应式属性========================================
  // 操作日志列表与筛选状态
  const state = useState<OperLogState>("oper-log", () => ({
    list: [] as OperLog[],
    total: 0,
    loading: false,
    statsLoading: false,
    query: {
      pageIndex: 1,
      pageSize: 10,
      module: undefined,
      title: undefined,
      businessType: undefined,
      operName: undefined,
      status: undefined,
      operIp: undefined,
      beginTime: undefined,
      endTime: undefined,
    },
    stats: null,
  }));

  //========================================工具方法========================================
  /**
   * 分页查询操作日志（列表不含大字段）
   */
  async function fetchList(query?: Partial<OperLogQuery>) {
    try {
      if (query) {
        state.value.query = { ...state.value.query, ...query };
      }

      const snapshot = stableQuery(state.value.query);
      const response = await withListCache(
        queryKeys.operLog.list(snapshot),
        () =>
          clientApiFetch<ApiResponse<ListResponse<OperLog>>>(
            "/api/system/oper-log",
            {
              method: "GET",
              query: {
                pageIndex: snapshot.pageIndex,
                pageSize: snapshot.pageSize,
                ...(snapshot.module && { module: snapshot.module }),
                ...(snapshot.title && { title: snapshot.title }),
                ...(snapshot.businessType !== undefined && {
                  businessType: snapshot.businessType,
                }),
                ...(snapshot.operName && { operName: snapshot.operName }),
                ...(snapshot.status !== undefined && {
                  status: snapshot.status,
                }),
                ...(snapshot.operIp && { operIp: snapshot.operIp }),
                ...(snapshot.beginTime && { beginTime: snapshot.beginTime }),
                ...(snapshot.endTime && { endTime: snapshot.endTime }),
              },
            },
          ),
        (loading) => {
          state.value.loading = loading;
        },
      );

      if (response.code === 200) {
        state.value.list = response.data?.list ?? [];
        state.value.total = response.data?.total ?? 0;
      }
    } catch (error) {
      console.error("[OperLogStore] 获取操作日志列表失败:", error);
      state.value.list = [];
      state.value.total = 0;
      state.value.loading = false;
    }
  }

  /**
   * 使列表缓存失效后重新拉取
   */
  async function refreshList() {
    await invalidateQuery(queryKeys.operLog.all);
    await fetchList();
  }

  /**
   * 按 Id 获取操作日志详情（含 requestParam / jsonResult）
   */
  async function fetchById(id: string | number): Promise<OperLog | null> {
    const response = await clientApiFetch<ApiResponse<OperLog>>(
      `/api/system/oper-log/${id}`,
      { method: "GET" },
    );

    if (response.code === 200) {
      return response.data ?? null;
    }
    return null;
  }

  /**
   * 拉取统计概览
   */
  async function fetchStats() {
    state.value.statsLoading = true;
    try {
      const response = await cachedQuery(
        queryKeys.operLog.stats,
        () =>
          clientApiFetch<ApiResponse<OperLogStats>>(
            "/api/system/oper-log/stats",
            { method: "GET" },
          ),
        LIST_STALE_MS,
      );

      if (response.code === 200) {
        state.value.stats = {
          ...EMPTY_STATS,
          ...(response.data ?? {}),
        };
      }
    } catch (error) {
      console.error("[OperLogStore] 获取操作日志统计失败:", error);
      state.value.stats = { ...EMPTY_STATS };
    } finally {
      state.value.statsLoading = false;
    }
  }

  /**
   * 批量删除操作日志
   */
  async function deleteLogs(ids: (string | number)[]) {
    const response = await clientApiFetch("/api/system/oper-log", {
      method: "DELETE",
      body: { ids },
    });

    if (response.code === 200 && response.data) {
      await invalidateQuery(queryKeys.operLog.all);
      await Promise.all([fetchList(), fetchStats()]);
    }

    return response;
  }

  /**
   * 重置查询条件（保留分页默认值）
   */
  function resetQuery() {
    state.value.query = {
      pageIndex: 1,
      pageSize: 10,
      module: undefined,
      title: undefined,
      businessType: undefined,
      operName: undefined,
      status: undefined,
      operIp: undefined,
      beginTime: undefined,
      endTime: undefined,
    };
  }

  return {
    list: computed(() => state.value.list),
    total: computed(() => state.value.total),
    loading: computed(() => state.value.loading),
    statsLoading: computed(() => state.value.statsLoading),
    query: computed(() => state.value.query),
    stats: computed(() => state.value.stats),
    fetchList,
    refreshList,
    fetchById,
    fetchStats,
    deleteLogs,
    resetQuery,
  };
});
