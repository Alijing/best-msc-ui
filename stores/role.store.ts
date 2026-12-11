/**
 * 角色管理 Store
 */
import { defineStore } from "pinia";
import type { ApiResponse, DictItem, ListResponse } from "~/types/api";
import type {
  Role,
  RoleMenuPermPayload,
  RoleMenuTreeNode,
  RolePermOption,
  RoleQuery,
  RoleRequest,
} from "~/stores/types/role";

/** 操作权限字典编码（仅用于展示标签，候选以节点 availablePermissions 为准） */
export const ROLE_MENU_PERM_DICT_CODE = "sys_menu_permission";

const DEFAULT_PERM_OPTIONS: RolePermOption[] = MENU_PERMISSION_OPTIONS.map(
  (item) => ({
    label: item.label,
    value: item.value,
  }),
);

export interface RoleState {
  list: Role[];
  total: number;
  loading: boolean;
  query: RoleQuery;
  // 编码验证状态
  codeValidating: boolean;
  codeError: string;
  // 角色字典
  roleDict: DictItem[];
}

export const useRoleStore = defineStore("role", () => {
  const state = useState<RoleState>("role", () => ({
    list: [] as Role[],
    total: 0,
    loading: false,
    query: {
      pageIndex: 1,
      pageSize: 10,
      name: undefined,
      code: undefined,
      status: undefined,
    },
    codeValidating: false,
    codeError: "",
    roleDict: [],
  }));

  /**
   * 获取角色列表
   */
  async function fetchList(query?: Partial<RoleQuery>) {
    try {
      if (query) {
        state.value.query = { ...state.value.query, ...query };
      }

      const snapshot = stableQuery(state.value.query);
      const response = await withListCache(
        queryKeys.role.list(snapshot),
        () =>
          clientApiFetch<ApiResponse<ListResponse<Role>>>("/api/system/role", {
            method: "GET",
            query: {
              pageIndex: snapshot.pageIndex,
              pageSize: snapshot.pageSize,
              ...(snapshot.name && { name: snapshot.name }),
              ...(snapshot.code && { code: snapshot.code }),
              ...(snapshot.status !== undefined && { status: snapshot.status }),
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
      console.error("[RoleStore] 获取角色列表失败:", error);
      state.value.list = [];
      state.value.total = 0;
      state.value.loading = false;
    }
  }

  async function refreshList() {
    await invalidateQuery(queryKeys.role.all);
    await fetchList();
  }

  /**
   * 根据ID获取角色详情
   */
  async function fetchRoleById(
    id: string | number,
  ): Promise<RoleRequest | null> {
    const response = await clientApiFetch(`/api/system/role/${id}`, {
      method: "GET",
    });

    if (response.code === 200) {
      return response.data as RoleRequest || null;
    }
    return null;
  }

  /**
   * 创建角色
   */
  async function createRole(payload: RoleRequest) {
    const data = await clientApiFetch("/api/system/role", {
      method: "POST",
      body: payload,
    });

    if (data.code === 200) {
      await refreshList();
    }

    return data;
  }

  /**
   * 更新角色
   */
  async function updateRole(payload: RoleRequest) {
    const data = await clientApiFetch("/api/system/role", {
      method: "PUT",
      body: payload,
    });

    if (data.code === 200) {
      await refreshList();
    }

    return data;
  }

  /**
   * 删除角色
   */
  async function deleteRole(ids: (string | number)[]) {
    const response = await clientApiFetch("/api/system/role", {
      method: "DELETE",
      body: { ids },
    });

    if (response.code === 200 && response.data) {
      await refreshList();
    }

    return response;
  }

  /**
   * 重置查询条件
   */
  function resetQuery() {
    state.value.query = {
      pageIndex: 1,
      pageSize: 10,
      name: undefined,
      code: undefined,
      status: undefined,
    };
  }

  /**
   * 验证角色编码唯一性
   */
  async function validateCode(code: string, excludeId?: string | number) {
    // 清空之前的错误
    state.value.codeError = "";

    // 如果为空，不验证
    if (!code) {
      return;
    }

    state.value.codeValidating = true;

    try {
      const params: any = { code };
      if (excludeId !== undefined && excludeId !== null) {
        params.id = String(excludeId);
      }

      const response = await clientApiFetch<ApiResponse<boolean>>(
        "/api/system/role/check-code",
        {
          method: "GET",
          params,
        },
      );

      if (response.code === 200 && !response.data) {
        state.value.codeError = response.msg || "角色编码已存在";
      }
    } catch (error) {
      console.error("[RoleStore] 验证角色编码失败:", error);
      state.value.codeError = "验证失败，请重试";
    } finally {
      state.value.codeValidating = false;
    }
  }

  /**
   * 清除编码验证错误
   */
  function clearCodeError() {
    state.value.codeError = "";
  }

  /**
   * 获取角色字典
   */
  async function fetchDict() {
    const response = await cachedQuery(
      queryKeys.role.dict,
      () =>
        clientApiFetch<ApiResponse<DictItem[]>>("/api/system/role/dict", {
          method: "GET",
        }),
      DICT_STALE_MS,
    );

    if (response.code === 200) {
      state.value.roleDict = (response.data as unknown as DictItem[]) || [];
    }
    return state.value.roleDict;
  }

  /**
   * 查询角色菜单权限树
   */
  async function fetchMenuPerm(
    roleId: string | number,
  ): Promise<RoleMenuTreeNode[]> {
    const response = await clientApiFetch<RoleMenuTreeNode[]>(
      `/api/system/role/menu-ref/${roleId}`,
      { method: "GET" },
    );

    if (response.code === 200) {
      return response.data ?? [];
    }
    return [];
  }

  /**
   * 全量覆盖设置角色菜单及操作权限
   */
  async function assignMenuPerm(
    roleId: string | number,
    payload: RoleMenuPermPayload[],
  ) {
    const response = await clientApiFetch<boolean>(
      `/api/system/role/menu-ref/${roleId}`,
      {
        method: "PUT",
        body: { items: payload },
      },
    );

    if (response.code === 200) {
      await invalidateQuery(queryKeys.role.menuPerm(roleId));
    }

    return response;
  }

  /**
   * 操作权限标签：字典 sys_menu_permission，失败则用本地枚举。
   * 勾选候选以角色树节点 availablePermissions 为准。
   */
  async function fetchPermOptions(): Promise<RolePermOption[]> {
    try {
      const dictStore = useDictStore();
      const data = await dictStore.fetchDictData(ROLE_MENU_PERM_DICT_CODE);
      const options = dictStore.flattenDictOptions(data?.items);
      if (options.length) {
        return options;
      }
    } catch (error) {
      console.warn("[RoleStore] 加载操作权限字典失败，使用本地兜底", error);
    }
    return DEFAULT_PERM_OPTIONS;
  }

  return {
    list: computed(() => state.value.list),
    total: computed(() => state.value.total),
    loading: computed(() => state.value.loading),
    query: computed(() => state.value.query),
    codeValidating: computed(() => state.value.codeValidating),
    codeError: computed(() => state.value.codeError),
    roleDict: computed(() => state.value.roleDict),
    fetchList,
    fetchRoleById,
    createRole,
    updateRole,
    deleteRole,
    resetQuery,
    validateCode,
    clearCodeError,
    fetchDict,
    fetchMenuPerm,
    assignMenuPerm,
    fetchPermOptions,
  };
});

