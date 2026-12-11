/**
 * 按钮级权限：基于登录态 perms（完整码，如 sys:user:add）
 */
export function usePermission() {
  const userStore = useUserStore();

  /** 是否拥有指定完整权限码 */
  function hasPerm(code: string): boolean {
    return userStore.hasPerm(code);
  }

  /** 是否拥有任一完整权限码 */
  function hasAnyPerm(...codes: string[]): boolean {
    return userStore.hasAnyPerm(...codes);
  }

  /** 是否同时拥有全部权限码 */
  function hasAllPerm(...codes: string[]): boolean {
    return userStore.hasAllPerm(...codes);
  }

  /** 基于模块 permKey 判断是否有某操作 */
  function hasAction(permKey: string, action: PermAction): boolean {
    return hasPerm(buildPermCode(permKey, action));
  }

  /** 调用 /auth/refresh 同步最新 perms（改角色权限后） */
  async function refreshPerms() {
    return userStore.refreshPerms();
  }

  return {
    hasPerm,
    hasAnyPerm,
    hasAllPerm,
    hasAction,
    refreshPerms,
    permissions: computed(() => userStore.permissions),
  };
}
