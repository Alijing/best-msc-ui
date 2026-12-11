/**
 * 小说管理 Store
 */
import { defineStore } from "pinia";
import type { ApiResponse, ListResponse } from "~/types/api";
import type { Novel, NovelQuery, NovelRequest } from "~/stores/types/novel";

export interface NovelState {
  list: Novel[];
  total: number;
  loading: boolean;
  query: NovelQuery;
}

export const useNovelStore = defineStore("novel", () => {
  const state = useState<NovelState>("novel-manage", () => ({
    list: [],
    total: 0,
    loading: false,
    query: {
      pageIndex: 1,
      pageSize: 10,
      name: undefined,
    },
  }));

  // 获取小说列表
  async function fetchList(query?: Partial<NovelQuery>) {
    try {
      if (query) {
        state.value.query = { ...state.value.query, ...query };
      }

      const snapshot = stableQuery(state.value.query);
      const response = await withListCache(
        queryKeys.novel.list(snapshot),
        () =>
          clientApiFetch<ListResponse<Novel>>("/api/book/novel", {
            method: "GET",
            query: {
              pageIndex: snapshot.pageIndex,
              pageSize: snapshot.pageSize,
              ...(snapshot.name && { name: snapshot.name }),
            },
          }),
        (loading) => {
          state.value.loading = loading;
        },
      );

      if (response.code === 200) {
        state.value.list = response.data?.list ?? [];
        state.value.total = response.data?.total ?? 0;
      }
    } catch (error) {
      console.error("[NovelStore] 获取小说列表失败:", error);
      state.value.list = [];
      state.value.total = 0;
      state.value.loading = false;
    }
  }

  // 刷新列表
  async function refreshList() {
    await invalidateQuery(queryKeys.novel.all);
    await fetchList();
  }

  async function fetchNovelById(id: string | number): Promise<Novel | null> {
    const response = await clientApiFetch<Novel>(`/api/book/novel/${id}`);
    if (response.code === 200 && response.data) {
      return response.data;
    }
    return null;
  }

  async function createNovel(payload: NovelRequest) {
    const data = await clientApiFetch<string | number>("/api/book/novel", {
      method: "POST",
      body: {
        name: payload.name,
        path: payload.path,
      },
    });

    if (data.code === 200) {
      state.value.query.pageIndex = 1;
      await refreshList();
    }

    return data;
  }

  async function updateNovel(payload: NovelRequest) {
    const data = await clientApiFetch<string | number>("/api/book/novel", {
      method: "PUT",
      body: payload,
    });

    if (data.code === 200) {
      await refreshList();
    }

    return data;
  }

  async function deleteNovels(ids: Array<string | number>) {
    const response = await clientApiFetch<boolean>("/api/book/novel", {
      method: "DELETE",
      body: { ids },
    });

    if (response.code === 200) {
      await refreshList();
    }

    return response;
  }

  function resetQuery() {
    state.value.query = {
      pageIndex: 1,
      pageSize: 10,
      name: undefined,
    };
  }

  return {
    list: computed(() => state.value.list),
    total: computed(() => state.value.total),
    loading: computed(() => state.value.loading),
    query: computed(() => state.value.query),
    fetchList,
    fetchNovelById,
    createNovel,
    updateNovel,
    deleteNovels,
    resetQuery,
  };
});
