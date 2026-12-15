/**
 * 权限码工具
 * 规则：菜单可见 = permKey；按钮 = permKey:action（query/add/modify/delete）
 * permKey 须与菜单管理配置一致（以登录 menus[].permKey / perms 为准）
 */

/** 与当前库中菜单 permKey 对齐（菜单改了这里也要改） */
export const PERM_KEY = {
  USER: "sys:user:mgt",
  ROLE: "sys:role:mgt",
  MENU: "sys:menu:mgt",
  DEPARTMENT: "sys:department:mgt",
  DICT: "sys:dict:mgt",
  /** 操作日志 */
  OPER_LOG: "sys:operlog:mgt",
  PERFORMER: "video:performer",
  /** 情趣视频 */
  TASTE: "video:list",
  /** 小说列表 */
  NOVEL: "novel:list",
  /** 网页数据采集 */
  CRAWL: "book:collect",
  DASHBOARD: "dashboard:",
  ANALYSIS: "analysis:",
  SETTING: "sys:setting",
} as const;

export type PermAction = "query" | "add" | "modify" | "delete";

export type PermKeyValue = (typeof PERM_KEY)[keyof typeof PERM_KEY];

/** 拼接完整按钮权限码，如 sys:user:mgt:add */
export function buildPermCode(
  permKey: string,
  action: PermAction,
): string {
  return `${permKey}:${action}`;
}
