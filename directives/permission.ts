import type { Directive, DirectiveBinding } from "vue";
import { watch, type WatchStopHandle } from "vue";

type PermissionValue = string | string[] | null | undefined;

type PermissionEl = HTMLElement & {
  /** 指令挂载前的原始 display */
  __permDisplay?: string;
  /** 停止监听登录态 perms */
  __permStop?: WatchStopHandle;
};

function resolveCodes(value: PermissionValue): string[] {
  if (value == null || value === "") {
    return [];
  }
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is string => typeof item === "string" && !!item,
    );
  }
  if (typeof value === "string") {
    return [value];
  }
  return [];
}

function isAllowed(
  binding: DirectiveBinding<PermissionValue>,
  codes: string[],
): boolean {
  const userStore = useUserStore();
  return binding.modifiers.all
    ? userStore.hasAllPerm(...codes)
    : userStore.hasAnyPerm(...codes);
}

function applyPermission(
  el: PermissionEl,
  binding: DirectiveBinding<PermissionValue>,
) {
  const codes = resolveCodes(binding.value);
  // 未传权限码时不拦截
  if (!codes.length) {
    restoreElement(el, binding);
    return;
  }

  const allowed = isAllowed(binding, codes);

  if (binding.modifiers.disable) {
    if (el.__permDisplay !== undefined) {
      el.style.display = el.__permDisplay;
      delete el.__permDisplay;
    }
    if ("disabled" in el) {
      (el as HTMLButtonElement).disabled = !allowed;
    }
    el.classList.toggle("opacity-50", !allowed);
    el.classList.toggle("pointer-events-none", !allowed);
    el.setAttribute("aria-disabled", allowed ? "false" : "true");
    return;
  }

  if (!allowed) {
    if (el.__permDisplay === undefined) {
      el.__permDisplay = el.style.display;
    }
    el.style.display = "none";
    return;
  }

  restoreElement(el, binding);
}

function restoreElement(
  el: PermissionEl,
  binding: DirectiveBinding<PermissionValue>,
) {
  if (binding.modifiers.disable) {
    if ("disabled" in el) {
      (el as HTMLButtonElement).disabled = false;
    }
    el.classList.remove("opacity-50", "pointer-events-none");
    el.setAttribute("aria-disabled", "false");
    return;
  }
  if (el.__permDisplay !== undefined) {
    el.style.display = el.__permDisplay;
    delete el.__permDisplay;
  } else {
    el.style.display = "";
  }
}

function bindStoreWatch(
  el: PermissionEl,
  binding: DirectiveBinding<PermissionValue>,
) {
  el.__permStop?.();
  // perms 异步刷新后重新判定（角色授权 / refresh）
  const userStore = useUserStore();
  el.__permStop = watch(
    () => [userStore.permissions.slice(), userStore.user?.roles?.slice()],
    () => applyPermission(el, binding),
    { flush: "post" },
  );
}

/**
 * v-permission="'sys:user:add'"
 * v-permission="['sys:user:add', 'sys:user:modify']"  // 任一即可
 * v-permission.all="['a', 'b']"  // 需全部
 * v-permission.disable="'sys:user:add'"  // 无权限禁用而非隐藏
 */
const permissionDirective: Directive<PermissionEl, PermissionValue> = {
  // SSR：无权限时直接带上 display:none，避免首屏闪一下
  getSSRProps(binding) {
    const codes = resolveCodes(binding.value);
    if (!codes.length) {
      return {};
    }
    try {
      if (!isAllowed(binding as DirectiveBinding<PermissionValue>, codes)) {
        return { style: { display: "none" } };
      }
    } catch {
      // SSR 阶段 store 未就绪时不拦
    }
    return {};
  },
  mounted(el, binding) {
    applyPermission(el, binding);
    bindStoreWatch(el, binding);
  },
  updated(el, binding) {
    applyPermission(el, binding);
    bindStoreWatch(el, binding);
  },
  unmounted(el) {
    el.__permStop?.();
    delete el.__permStop;
  },
};

export default permissionDirective;
