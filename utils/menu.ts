/** 菜单类型：1 目录，2 菜单（按钮后续扩展） */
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
