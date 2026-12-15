/**
 * 兴趣视频管理 Store
 */
import { defineStore } from "pinia";
import { useDebounceFn } from "@vueuse/core";
import type { ApiResponse, DictItem, ListResponse } from "~/types/api";
import type {
  TasteVideo,
  TasteVideoQuery,
  TasteVideoRequest,
} from "~/stores/types/tasteVideo";

export interface TasteVideoState {
  list: TasteVideo[];
  total: number;
  loading: boolean;
  query: TasteVideoQuery;
  performerDict: DictItem[];
  // 车牌号验证状态
  numberValidating: boolean;
  numberError: string;
  // 预览图片
  previewImages: string[];
  previewLoading: boolean;
}

export const useTasteVideoStore = defineStore("tasteVideo", () => {
  const state = useState<TasteVideoState>("tasteVideo", () => ({
    list: [],
    total: 0,
    loading: false,
    query: {
      pageIndex: 1,
      pageSize: 10,
      number: undefined,
      performer: undefined,
      rating: undefined,
      status: undefined,
      gmtCreate: undefined,
    },
    performerDict: [],
    numberValidating: false,
    numberError: "",
    previewImages: [],
    previewLoading: false,
  }));
  const toast = useToast();

  // 初始化时监听演员变更事件
  if (import.meta.client) {
    const { on } = useEventBus();
    on(EVENTS.PERFORMER_CHANGED, async ({ action }) => {
      console.log("[TasteVideoStore] 检测到演员变更:", action);
      state.value.performerDict = [];
      await invalidateQuery(queryKeys.performer.dict);
      await fetchPerformerDict();
    });
  }

  /**
   * 获取视频列表
   */
  async function fetchList(query?: Partial<TasteVideoQuery>) {
    try {
      if (query) {
        state.value.query = { ...state.value.query, ...query };
      }

      const snapshot = stableQuery(state.value.query);
      const response = await withListCache(
        queryKeys.tasteVideo.list(snapshot),
        () =>
          clientApiFetch<ApiResponse<ListResponse<TasteVideo>>>("/api/video/taste", {
            method: "GET",
            query: {
              pageIndex: snapshot.pageIndex,
              pageSize: snapshot.pageSize,
              ...(snapshot.number && { number: snapshot.number }),
              ...(snapshot.performer && { performer: snapshot.performer }),
              ...(snapshot.rating !== undefined && { rating: snapshot.rating }),
              ...(snapshot.status !== undefined && { status: snapshot.status }),
              ...(snapshot.gmtCreate && { gmtCreate: snapshot.gmtCreate }),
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
      console.error("[TasteVideoStore] 获取视频列表失败:", error);
      state.value.list = [];
      state.value.total = 0;
      state.value.loading = false;
    }
  }

  async function refreshList() {
    await invalidateQuery(queryKeys.tasteVideo.all);
    await fetchList();
  }

  /**
   * 根据ID获取视频详情
   */
  async function fetchVideoById(
    id: string | number,
  ): Promise<TasteVideoRequest | null> {
    try {
      const response = await clientApiFetch<ApiResponse<TasteVideoRequest>>(
        `/api/video/taste/${id}`,
        {
          method: "GET",
        },
      );

      if (response.code === 200) {
        return response.data as unknown as TasteVideoRequest;
      }
      throw new Error(response.msg || "获取菜单详情失败");
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "获取菜单详情失败";
      toast.add({
        title: "错误",
        description: errorMessage,
        color: "error",
      });
      throw error;
    }
  }

  /**
   * 创建视频
   */
  async function createVideo(payload: TasteVideoRequest) {
    const data = await clientApiFetch<ApiResponse<boolean>>(
      "/api/video/taste",
      {
        method: "POST",
        body: payload,
      },
    );

    if (data.code === 200) {
      await refreshList();
    }

    return data;
  }

  /**
   * 更新视频
   */
  async function updateVideo(payload: Partial<TasteVideoRequest>) {
    const data = await clientApiFetch<ApiResponse<boolean>>(
      "/api/video/taste",
      {
        method: "PUT",
        body: payload,
      },
    );

    if (data.code === 200) {
      await refreshList();
    }

    return data;
  }

  /**
   * 更新视频状态（仅传 id，具体状态由后端处理）
   */
  async function updateVideoStatus(id: string | number) {
    const data = await clientApiFetch<ApiResponse<boolean>>(
      `/api/video/taste/status/${id}`,
      {
        method: "PUT",
      },
    );

    if (data.code === 200) {
      await refreshList();
    }

    return data;
  }

  /**
   * 删除视频
   */
  async function deleteVideo(ids: (string | number)[]) {
    const response = await clientApiFetch<ApiResponse<boolean>>(
      `/api/video/taste`,
      {
        method: "DELETE",
        body: { ids },
      },
    );

    if (response.code === 200 && response.data) {
      await refreshList();
    }

    return response;
  }

  /**
   * 获取演员字典
   */
  async function fetchPerformerDict() {
    const response = await cachedQuery(
      queryKeys.performer.dict,
      () =>
        clientApiFetch<ApiResponse<DictItem[]>>("/api/video/performer/dict", {
          method: "GET",
        }),
      DICT_STALE_MS,
    );

    if (response.code === 200) {
      state.value.performerDict =
        (response.data as unknown as DictItem[]) || [];
    }
    return state.value.performerDict;
  }

  /**
   * 重置查询条件
   */
  function resetQuery() {
    state.value.query = {
      pageIndex: 1,
      pageSize: 10,
      number: undefined,
      performer: undefined,
      rating: undefined,
      status: undefined,
      gmtCreate: undefined,
    };
  }

  /**
   * 验证车牌号
   */
  async function validateNumber(
    number: string,
    excludeId?: number | string | null,
  ) {
    // 清空之前的错误
    state.value.numberError = "";

    // 如果为空，不验证
    if (!number) {
      return;
    }

    state.value.numberValidating = true;

    try {
      const params: any = { number };
      if (excludeId !== undefined && excludeId !== null) {
        params.excludeId = excludeId;
      }

      const response = await clientApiFetch<ApiResponse<boolean>>(
        "/api/video/taste/check-number",
        {
          method: "GET",
          params,
        },
      );

      if (response.code === 200 && !response.data) {
        state.value.numberError = response.msg || "车牌号已存在";
      }
    } catch (error) {
      console.error("[TasteVideoStore] 验证车牌号失败:", error);
      state.value.numberError = "验证失败，请重试";
    } finally {
      state.value.numberValidating = false;
    }
  }

  // 创建防抖函数（只创建一次）
  const debouncedValidateNumber = useDebounceFn(
    (number: string, excludeId?: number | string | null) => {
      void validateNumber(number, excludeId);
    },
    500,
  );

  /**
   * 失焦时验证车牌号（带防抖）
   */
  function validateNumberOnBlur(
    number: string,
    excludeId?: number | string | null,
  ) {
    void debouncedValidateNumber(number, excludeId);
  }

  /**
   * 清除车牌号验证错误
   */
  function clearNumberError() {
    state.value.numberError = "";
  }

  /**
   * 获取预览图片
   */
  async function fetchPreviewImages(videoId: number | string | null) {
    if (videoId === null || videoId === undefined || videoId === "") {
      state.value.previewImages = [];
      state.value.previewLoading = false;
      return;
    }

    const key = queryKeys.tasteVideo.preview(videoId);
    const cached = getQueryClient().getQueryData(key);
    if (cached === undefined) {
      state.value.previewLoading = true;
      state.value.previewImages = [];
    }

    try {
      const response = await cachedQuery(key, () =>
        clientApiFetch<ApiResponse<string[]>>(
          `/api/video/taste/preview/${videoId}`,
        ),
      );
      console.log("[TasteVideoStore] 获取预览图片:", response);

      if (response.code === 200) {
        // whatslink 需经服务端代理（带原站 Referer），否则浏览器直连会 429
        state.value.previewImages = (response.data as unknown as string[])
          .filter((img) => img)
          .map((img) => toDisplayImageUrl(img));
      }
    } catch (error: unknown) {
      console.error("[TasteVideoStore] 获取预览图片失败:", error);
      state.value.previewImages = [];
      // ✅ 在这里弹出 toast
      const toast = useToast();
      toast.add({
        title: "加载失败",
        description: (error as Error).message || "获取预览图片失败",
        color: "error",
        icon: "i-heroicons-exclamation-circle",
      });
    } finally {
      state.value.previewLoading = false;
    }
  }

  /**
   * 清除预览图片
   */
  function clearPreviewImages() {
    if (import.meta.client) {
      for (const url of state.value.previewImages) {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      }
    }
    state.value.previewImages = [];
    state.value.previewLoading = false;
  }

  return {
    list: computed(() => state.value.list),
    total: computed(() => state.value.total),
    loading: computed(() => state.value.loading),
    query: computed(() => state.value.query),
    performerDict: computed(() => state.value.performerDict),
    numberValidating: computed(() => state.value.numberValidating),
    numberError: computed(() => state.value.numberError),
    previewImages: computed(() => state.value.previewImages),
    previewLoading: computed(() => state.value.previewLoading),
    fetchList,
    fetchVideoById,
    createVideo,
    updateVideo,
    updateVideoStatus,
    deleteVideo,
    fetchPerformerDict,
    resetQuery,
    validateNumberOnBlur,
    clearNumberError,
    fetchPreviewImages,
    clearPreviewImages,
  };
});
