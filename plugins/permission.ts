/**
 * 注册 v-permission（SSR + 客户端）
 * 注意：不要直接绑在 Nuxt UI 的 UButton 等组件上（SPA 下可能不生效），
 * 业务页请用 v-if="hasPerm(code)" 或 <PermissionGate :code="...">。
 */
import permissionDirective from "~/directives/permission";

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive("permission", permissionDirective);
});
