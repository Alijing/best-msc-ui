import { defineStore } from "pinia";
import type { User, LoginResponse, TokenInfo } from "~/stores/types/user";
import type { MenuNode } from "~/stores/types/menu";

export const useUserStore = defineStore("user", () => {
  const user = ref<User | null>(null);
  const menus = ref<MenuNode[]>([]);
  const permissions = ref<string[]>([]);

  const isLoggedIn = computed(() => !!user.value);

  /** 超管角色直接放行（后端通常也会下发全量 perms） */
  function isAdminRole() {
    return (user.value?.roles || []).includes("ADMIN");
  }

  /**
   * 是否拥有完整权限码（如 sys:user:add）
   * 数据来自登录 / refresh 的 perms
   */
  function hasPerm(code: string) {
    if (!code || !user.value) return false;
    if (isAdminRole()) return true;
    return permissions.value.includes(code);
  }

  /** 是否拥有任一完整权限码 */
  function hasAnyPerm(...codes: string[]) {
    if (!codes.length) return true;
    return codes.some((code) => hasPerm(code));
  }

  /** 是否同时拥有全部权限码 */
  function hasAllPerm(...codes: string[]) {
    if (!codes.length) return true;
    return codes.every((code) => hasPerm(code));
  }

  /** @deprecated 使用 hasPerm；保留别名避免旧调用报错 */
  const hasPermission = hasPerm;

  /**
   * 从登录响应中设置用户信息
   */
  function avatarStorageKey(id: string | number) {
    return `best-msc-avatar:${id}`;
  }

  function readStoredAvatar(id: string | number) {
    if (!import.meta.client) {
      return null;
    }
    return localStorage.getItem(avatarStorageKey(id));
  }

  function setUserFromLoginResponse(data: LoginResponse) {
    const normalizedMenus = (data.menus || []).map(normalizeMenuNode);
    const normalizedPerms = normalizePermissionList(data.perms);
    user.value = {
      id: data.userId,
      username: data.username,
      nickname: data.nickname,
      avatar: readStoredAvatar(data.userId) || data.avatar,
      menus: normalizedMenus,
      perms: normalizedPerms,
      roles: data.roles,
    };
    menus.value = normalizedMenus;
    permissions.value = normalizedPerms;
  }

  /** 归一菜单节点上的 permission 字段（兼容旧字符串缓存） */
  function normalizeMenuNode(node: MenuNode): MenuNode {
    return {
      ...node,
      permission: normalizePermissionList(node.permission),
      children: node.children?.map(normalizeMenuNode),
    };
  }

  /**
   * 获取当前用户信息（页面刷新时从 Cookie 恢复会话）
   * 底层走 /auth/refresh，会重建最新 menus / perms
   */
  async function fetchUserInfo() {
    try {
      const response = await clientApiFetch<LoginResponse>("/api/auth/me");
      if (response.code === 200 && response.data) {
        setUserFromLoginResponse(response.data as LoginResponse);
      }
      return response;
    } catch (error) {
      console.error("❌ [fetchUserInfo] 获取用户信息失败:", error);
      throw error;
    }
  }

  /** 改角色权限后调用：同步最新 perms，不必重登 */
  async function refreshPerms() {
    return fetchUserInfo();
  }

  /**
   * 用户登录
   */
  async function login(credentials: { account: string; password: string }) {
    try {
      console.log("[login] 登录中...");

      const response = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: credentials,
      });

      // 登录成功
      if (response.code === 200 && response.data) {
        const loginData = response.data as LoginResponse;
        setUserFromLoginResponse(loginData);

        const isLoggedIn = useState("isLoggedIn", () => false);
        isLoggedIn.value = true;

        console.log("✅ [login] 登录成功，用户:", loginData.username);
        return loginData as unknown as TokenInfo;
      }

      throw new Error(response.msg || "登录失败");
    } catch (error) {
      console.error("❌ [login] 登录失败:", error);
      throw error;
    }
  }

  /**
   * 头像上传。后端暂无头像接口，先把图片读成 data URL 保存在本地。
   */
  function uploadAvatar(file: File) {
    if (!user.value) {
      return Promise.reject(new Error("请先登录"));
    }
    if (!file.type.startsWith("image/")) {
      return Promise.reject(new Error("请选择图片文件"));
    }
    if (file.size > 2 * 1024 * 1024) {
      return Promise.reject(new Error("图片不能超过 2MB"));
    }

    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        if (!result || !user.value) {
          reject(new Error("读取图片失败"));
          return;
        }
        user.value = { ...user.value, avatar: result };
        localStorage.setItem(avatarStorageKey(user.value.id), result);
        resolve(result);
      };
      reader.onerror = () => reject(new Error("读取图片失败"));
      reader.readAsDataURL(file);
    });
  }

  async function logout() {
    try {
      console.log("👋 [logout] 开始处理登出...");

      await clientApiFetch("/api/auth/logout", { method: "GET" });

      console.log("✅ [logout] 服务端 Cookie 已清除");
    } catch (error) {
      console.error("❌ [logout] 登出请求失败:", error);
    } finally {
      user.value = null;
      menus.value = [];
      permissions.value = [];

      const isLoggedIn = useState("isLoggedIn", () => false);
      isLoggedIn.value = false;

      console.log("✅ [logout] 本地状态已重置");
    }
  }

  return {
    user,
    menus,
    permissions,
    isLoggedIn,
    hasPerm,
    hasAnyPerm,
    hasAllPerm,
    hasPermission,
    refreshPerms,
    fetchUserInfo,
    setUserFromLoginResponse,
    uploadAvatar,
    login,
    logout,
  };
});
