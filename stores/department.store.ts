/**
 * 部门管理 Store
 */
import { defineStore } from "pinia";
import type { ApiResponse, ListResponse } from "~/types/api";
import type {
  DepartmentNode,
  DepartmentOption,
  DepartmentQuery,
  DepartmentRequest,
} from "~/stores/types/department";

/** 后端约定：根节点 parentId 为 -1 */
export const DEPARTMENT_ROOT_PARENT_ID = "-1";

export interface DepartmentState {
  list: DepartmentNode[];
  total: number;
  loading: boolean;
  query: DepartmentQuery;
  simpleTree: DepartmentNode[];
}

function flattenOptions(
  nodes: DepartmentNode[],
  exclude: Set<string>,
  depth = 0,
): DepartmentOption[] {
  const options: DepartmentOption[] = [];
  for (const node of nodes) {
    const id = String(node.id);
    if (exclude.has(id)) {
      continue;
    }
    const prefix = depth > 0 ? `${"· ".repeat(depth)}` : "";
    options.push({
      label: `${prefix}${node.name}`,
      value: id,
    });
    if (node.children?.length) {
      options.push(...flattenOptions(node.children, exclude, depth + 1));
    }
  }
  return options;
}

function findNode(nodes: DepartmentNode[], id: string): DepartmentNode | null {
  for (const node of nodes) {
    if (String(node.id) === id) {
      return node;
    }
    const child = findNode(node.children ?? [], id);
    if (child) {
      return child;
    }
  }
  return null;
}

function collectIds(node: DepartmentNode): string[] {
  return [String(node.id), ...(node.children ?? []).flatMap((child) => collectIds(child))];
}

export const useDepartmentStore = defineStore("department", () => {
  const state = useState<DepartmentState>("department-manage", () => ({
    list: [],
    total: 0,
    loading: false,
    query: {
      pageIndex: 1,
      pageSize: 10,
      name: undefined,
      parentId: undefined,
    },
    simpleTree: [],
  }));

  async function fetchList(query?: Partial<DepartmentQuery>) {
    try {
      if (query) {
        state.value.query = { ...state.value.query, ...query };
      }

      const snapshot = stableQuery(state.value.query);
      const response = await withListCache(
        queryKeys.department.list(snapshot),
        () =>
          clientApiFetch<ListResponse<DepartmentNode>>("/api/system/department", {
            method: "GET",
            query: {
              pageIndex: snapshot.pageIndex,
              pageSize: snapshot.pageSize,
              ...(snapshot.name && { name: snapshot.name }),
              ...(snapshot.parentId !== undefined &&
                snapshot.parentId !== null &&
                snapshot.parentId !== "" && { parentId: snapshot.parentId }),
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
      console.error("[DepartmentStore] 获取部门列表失败:", error);
      state.value.list = [];
      state.value.total = 0;
      state.value.loading = false;
    }
  }

  async function refreshList() {
    await invalidateQuery(queryKeys.department.all);
    await invalidateQuery(queryKeys.user.departments);
    await fetchList();
  }

  async function fetchSimpleTree(force = false) {
    if (force) {
      await invalidateQuery(queryKeys.department.simple);
    }

    const response = await cachedQuery(
      queryKeys.department.simple,
      () =>
        clientApiFetch<DepartmentNode[]>("/api/system/department/simple", {
          method: "GET",
        }),
      DICT_STALE_MS,
    );

    if (response.code === 200) {
      state.value.simpleTree = response.data ?? [];
    }

    return state.value.simpleTree;
  }

  function buildParentOptions(excludeId?: string | number | null): DepartmentOption[] {
    const exclude = new Set<string>();
    if (excludeId !== undefined && excludeId !== null && excludeId !== "") {
      const node = findNode(state.value.simpleTree, String(excludeId))
        ?? findNode(state.value.list, String(excludeId));
      if (node) {
        collectIds(node).forEach((id) => exclude.add(id));
      } else {
        exclude.add(String(excludeId));
      }
    }

    return [
      { label: "无（根部门）", value: String(DEPARTMENT_ROOT_PARENT_ID) },
      ...flattenOptions(state.value.simpleTree, exclude),
    ];
  }

  async function createDepartment(payload: DepartmentRequest) {
    const response = await clientApiFetch<ApiResponse<number | string>>(
      "/api/system/department",
      {
        method: "POST",
        body: payload,
      },
    );

    if (response.code === 200) {
      await refreshList();
      await fetchSimpleTree(true);
    }

    return response;
  }

  async function updateDepartment(payload: DepartmentRequest) {
    const response = await clientApiFetch<ApiResponse<number | string>>(
      "/api/system/department",
      {
        method: "PUT",
        body: payload,
      },
    );

    if (response.code === 200) {
      await refreshList();
      await fetchSimpleTree(true);
    }

    return response;
  }

  async function deleteDepartments(ids: Array<string | number>) {
    const response = await clientApiFetch<ApiResponse<unknown>>(
      "/api/system/department",
      {
        method: "DELETE",
        body: { ids },
      },
    );

    if (response.code === 200) {
      await refreshList();
      await fetchSimpleTree(true);
    }

    return response;
  }

  function resetQuery() {
    state.value.query = {
      pageIndex: 1,
      pageSize: 10,
      name: undefined,
      parentId: undefined,
    };
  }

  return {
    list: computed(() => state.value.list),
    total: computed(() => state.value.total),
    loading: computed(() => state.value.loading),
    query: computed(() => state.value.query),
    simpleTree: computed(() => state.value.simpleTree),
    fetchList,
    refreshList,
    fetchSimpleTree,
    buildParentOptions,
    createDepartment,
    updateDepartment,
    deleteDepartments,
    resetQuery,
  };
});
