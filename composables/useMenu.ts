import type { MenuItem } from '~/stores/types/user'

/**
 * 菜单组合式函数
 * 提供权限过滤和面包屑生成功能
 */
export function useMenu() {
  const userStore = useUserStore()
  const route = useRoute()

  /**
   * 根据登录菜单树生成侧栏数据。
   * 后端登录/刷新已按角色过滤菜单；节点上的 permission 是按钮清单，不作为菜单可见性门槛。
   */
  function filterMenusByPermission(menus: MenuItem[]): MenuItem[] {
    function mapNode(item: MenuItem): MenuItem {
      return {
        ...item,
        // 兼容旧缓存：统一成数组
        permission: normalizePermissionList(item.permission),
        children: item.children?.map(mapNode),
      }
    }

    return menus.map(mapNode)
  }

  /**
   * 获取已过滤的菜单列表
   */
  const menus = computed(() => filterMenusByPermission(userStore.menus))

  /**
   * 生成面包屑；目录无落地页，不写入 path
   */
  function generateBreadcrumbs(): Array<{ name: string; path?: string }> {
    const crumbs: Array<{ name: string; path?: string }> = []

    // 查找当前路由对应的菜单项
    const findPath = (menuItems: MenuItem[], currentPath: string): boolean => {
      for (const item of menuItems) {
        if (item.path === currentPath) {
          crumbs.push({ name: item.name, path: item.path })
          return true
        }

        if (item.children) {
          if (findPath(item.children, currentPath)) {
            crumbs.unshift({
              name: item.name,
              path: isNavigableMenu(item.type, item.children) ? item.path : undefined,
            })
            return true
          }
        }
      }

      return false
    }

    findPath(userStore.menus, route.path)

    return [{ name: '首页', path: '/' }, ...crumbs]
  }

  const breadcrumbs = computed(() => generateBreadcrumbs())

  return {
    menus,
    breadcrumbs
  }
}
