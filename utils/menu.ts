/** 菜单类型：1 目录，2 菜单 */
export const MENU_TYPE = {
  DIRECTORY: 1,
  MENU: 2,
} as const;

export type MenuTypeValue = (typeof MENU_TYPE)[keyof typeof MENU_TYPE];

export const MENU_TYPE_OPTIONS = [
  { label: "目录", value: MENU_TYPE.DIRECTORY },
  { label: "菜单", value: MENU_TYPE.MENU },
] as const;

export const MENU_TYPE_LABEL: Record<MenuTypeValue, string> = {
  [MENU_TYPE.DIRECTORY]: "目录",
  [MENU_TYPE.MENU]: "菜单",
};

/** 合法按钮操作枚举 */
export const MENU_PERMISSION = {
  QUERY: "query",
  ADD: "add",
  MODIFY: "modify",
  DELETE: "delete",
} as const;

export type MenuPermissionValue =
  (typeof MENU_PERMISSION)[keyof typeof MENU_PERMISSION];

/** 菜单表单 / 鉴权候选用的按钮选项 */
export const MENU_PERMISSION_OPTIONS: Array<{
  label: string;
  value: MenuPermissionValue;
}> = [
  { label: "查询", value: MENU_PERMISSION.QUERY },
  { label: "新增", value: MENU_PERMISSION.ADD },
  { label: "修改", value: MENU_PERMISSION.MODIFY },
  { label: "删除", value: MENU_PERMISSION.DELETE },
];

/** 叶子菜单默认可用按钮 */
export const DEFAULT_MENU_PERMISSIONS: MenuPermissionValue[] = [
  MENU_PERMISSION.QUERY,
  MENU_PERMISSION.ADD,
  MENU_PERMISSION.MODIFY,
  MENU_PERMISSION.DELETE,
];

/** 根菜单约定 parentId */
export const MENU_ROOT_PARENT_ID = 0;

/**
 * 是否为目录。
 * 无 type 的旧数据：有子节点视为目录，否则视为菜单。
 */
export function isMenuDirectory(
  type?: number | null,
  children?: unknown[] | null,
): boolean {
  if (type === MENU_TYPE.DIRECTORY) return true;
  if (type === MENU_TYPE.MENU) return false;
  return Array.isArray(children) && children.length > 0;
}

/** 是否可路由跳转的菜单项 */
export function isNavigableMenu(
  type?: number | null,
  children?: unknown[] | null,
): boolean {
  return !isMenuDirectory(type, children);
}

/**
 * 将 permission 归一为 string[]。
 * 兼容旧缓存：逗号串 / JSON 字符串。
 */
export function normalizePermissionList(permission: unknown): string[] {
  if (permission == null || permission === "") {
    return [];
  }

  if (Array.isArray(permission)) {
    return permission.filter(
      (item): item is string => typeof item === "string" && item.length > 0,
    );
  }

  if (typeof permission === "string") {
    const trimmed = permission.trim();
    if (!trimmed) {
      return [];
    }

    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          return normalizePermissionList(parsed);
        }
      } catch {
        // 非 JSON 时按逗号分隔处理
      }
    }

    return trimmed
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

/**
 * 判断已授权列表是否包含指定操作（数组交集语义）。
 */
export function hasPermissionAction(
  granted: unknown,
  action: string,
): boolean {
  if (!action) {
    return false;
  }
  return normalizePermissionList(granted).includes(action);
}
