import ConfirmDialog from '~/components/ConfirmDialog.vue'
import { useUserStore } from '~/stores/user.store'

/**
 * 统一的退出登录确认流程，供顶栏和侧边栏用户卡片复用
 */
export function useLogout() {
  const userStore = useUserStore()
  const overlay = useOverlay()

  return async function logoutWithConfirm(): Promise<boolean> {
    const confirmDialog = overlay.create(ConfirmDialog, {
      destroyOnClose: true
    })
    const confirmed = await confirmDialog.open({
      title: '退出登录',
      message: '确定要退出当前账号吗？',
      confirmText: '退出'
    })
    if (!confirmed) {
      return false
    }

    await userStore.logout()
    await navigateTo('/login')
    return true
  }
}
