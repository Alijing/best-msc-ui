<script setup lang="ts">
import type { MenuNode } from '~/stores/types/menu'

//========================================类型========================================
// 扁平化后的可视菜单行
type NavRow = {
  // 唯一键，用于展开态与 DOM 映射
  key: string
  // 原始菜单节点
  node: MenuNode
  // 缩进层级
  depth: number
  // 是否为目录（只展开，不跳转）
  isDirectory: boolean
  // 当前路由是否命中本节点或其子孙
  isActiveBranch: boolean
  // 是否为当前选中的可跳转项（胶囊锚定目标）
  isActiveLeaf: boolean
  // 用户点击展开时的交错序号；-1 表示不播入场动画
  staggerIndex: number
}

// 胶囊几何（相对导航容器）
type CapsuleBox = {
  top: number
  left: number
  width: number
  height: number
}

//========================================Props========================================
const props = defineProps<{
  // 后端菜单树
  menus: MenuNode[]
  // 侧栏是否折叠为仅图标
  collapsed: boolean
}>()

//========================================响应式属性========================================
const route = useRoute()

// 导航容器，用于计算胶囊相对坐标
const navRef = ref<HTMLElement | null>(null)

// 受控展开的目录 id 列表
const openMenus = ref<string[]>([])

// 当前正在交错展开的目录 key（仅用户点击；路由自动展开不设）
const staggerParentKey = ref<string | null>(null)

// 交错展开期间用 rAF 跟踪胶囊，避免 transform 入场导致错位
const staggerTracking = ref(false)

// 折叠态气泡条目（分组标题 / 可跳转链接）
type PopoverEntry =
  | { kind: 'group'; key: string; label: string }
  | { kind: 'link'; key: string; node: MenuNode }

// 胶囊当前几何与过渡
const capsule = reactive({
  top: 0,
  left: 0,
  width: 0,
  height: 0,
  opacity: 0,
  transition: 'none' as string,
})

// 交错入场参数：每项间隔 / 动画时长 / 最多延迟项数
const STAGGER_STEP_MS = 70
const STAGGER_DURATION_MS = 280
const STAGGER_MAX_INDEX = 7

// 动画世代号，避免快速切换时旧动画覆盖新目标
let animToken = 0

// 交错展开世代号，快速连点时取消上一次收尾
let staggerToken = 0

// 交错期间胶囊跟踪的 rAF id
let staggerRaf = 0

// 是否已完成首次定位（首帧不播滑动动画）
let hasPlaced = false

// 下一帧是否应播放滑动动画（仅路由切换时为 true）
let pendingAnimate = false

//========================================计算属性========================================
/** 当前路由是否命中该 path（支持子路径） */
function isPathActive(path?: string): boolean {
  if (!path) return false
  if (path === '/') return route.path === '/'
  return route.path === path || route.path.startsWith(`${path}/`)
}

/** 节点或其子孙是否命中当前路由 */
function containsActiveMenu(node: MenuNode): boolean {
  if (isNavigableMenu(node.type, node.children) && isPathActive(node.path)) {
    return true
  }
  return Boolean(node.children?.some((child) => containsActiveMenu(child)))
}

/** 按展开状态拍平成可视行 */
const visibleRows = computed<NavRow[]>(() => {
  const rows: NavRow[] = []
  const staggeringKey = staggerParentKey.value

  // staggerChildren：本层是否为「刚被用户点开」目录的直接子级
  const walk = (nodes: MenuNode[], depth: number, staggerChildren: boolean) => {
    let childIndex = 0

    for (const node of nodes) {
      const isDirectory = isMenuDirectory(node.type, node.children)
      const key = `menu-${node.id}`
      const isActiveBranch = containsActiveMenu(node)
      const isActiveLeaf =
        !isDirectory && isNavigableMenu(node.type, node.children) && isPathActive(node.path)

      rows.push({
        key,
        node,
        depth,
        isDirectory,
        isActiveBranch,
        isActiveLeaf,
        staggerIndex: staggerChildren ? childIndex : -1,
      })
      childIndex += 1

      // 展开态展示子级；折叠态子级改走气泡
      if (
        isDirectory &&
        node.children?.length &&
        !props.collapsed &&
        openMenus.value.includes(key)
      ) {
        walk(node.children, depth + 1, key === staggeringKey)
      }
    }
  }

  walk(props.menus || [], 0, false)
  return rows
})

/** 胶囊内联样式 */
const capsuleStyle = computed(() => ({
  top: `${capsule.top}px`,
  left: `${capsule.left}px`,
  width: `${capsule.width}px`,
  height: `${capsule.height}px`,
  opacity: capsule.opacity,
  transition: capsule.transition,
}))

//========================================工具方法========================================
/** 停止交错期间的胶囊逐帧跟踪 */
function stopStaggerTrack() {
  if (staggerRaf) {
    cancelAnimationFrame(staggerRaf)
    staggerRaf = 0
  }
  staggerTracking.value = false
}

/** 交错展开时每帧静默贴合胶囊（跟着 translateY 入场） */
function startStaggerTrack(token: number) {
  stopStaggerTrack()
  staggerTracking.value = true

  const tick = () => {
    if (token !== staggerToken) {
      return
    }

    const el = getActiveEl()
    if (!el || !navRef.value) {
      capsule.opacity = 0
      hasPlaced = false
    } else {
      const box = measureBox(el)
      if (box) {
        placeCapsule(box)
      }
    }

    staggerRaf = requestAnimationFrame(tick)
  }

  staggerRaf = requestAnimationFrame(tick)
}

/** 同步：默认展开当前路由所在分组（不播交错，避免进页慢放） */
function syncOpenMenus() {
  staggerToken += 1
  staggerParentKey.value = null
  stopStaggerTrack()

  const ids: string[] = []

  const walk = (nodes: MenuNode[]) => {
    for (const node of nodes) {
      if (node.children?.length && containsActiveMenu(node)) {
        ids.push(`menu-${node.id}`)
        walk(node.children)
      }
    }
  }

  walk(props.menus || [])
  openMenus.value = ids
}

/** 取目录直接子节点数量，用于估算交错总时长 */
function getDirectChildCount(key: string): number {
  const id = key.replace(/^menu-/, '')

  const find = (nodes: MenuNode[]): MenuNode | null => {
    for (const node of nodes) {
      if (String(node.id) === id) {
        return node
      }
      if (node.children?.length) {
        const hit = find(node.children)
        if (hit) {
          return hit
        }
      }
    }
    return null
  }

  return find(props.menus || [])?.children?.length ?? 0
}

/** 子项交错入场的 CSS delay */
function staggerDelayStyle(index: number) {
  if (index < 0) {
    return undefined
  }
  const delay = Math.min(index, STAGGER_MAX_INDEX) * STAGGER_STEP_MS
  return { animationDelay: `${delay}ms` }
}

/** 等待指定毫秒，可被 token 取消语义打断 */
function wait(ms: number, token: number) {
  return new Promise<boolean>((resolve) => {
    window.setTimeout(() => resolve(token === animToken), ms)
  })
}

/** 读取某元素相对导航容器的盒子 */
function measureBox(el: HTMLElement): CapsuleBox | null {
  const nav = navRef.value
  if (!nav) return null

  const navRect = nav.getBoundingClientRect()
  const rect = el.getBoundingClientRect()

  return {
    top: rect.top - navRect.top + nav.scrollTop,
    left: rect.left - navRect.left + nav.scrollLeft,
    width: rect.width,
    height: rect.height,
  }
}

/** 无瞬时过渡把胶囊放到目标（首帧 / resize） */
function placeCapsule(box: CapsuleBox) {
  capsule.transition = 'none'
  capsule.top = box.top
  capsule.left = box.left
  capsule.width = box.width
  capsule.height = box.height
  capsule.opacity = 1
  hasPlaced = true
}

/**
 * 胶囊滑动：先向移动方向拉长，再弹性回弹到目标尺寸。
 * 向下：顶边先不动拉高 → 再顶边跟上并回弹高度
 * 向上：顶边先上移拉高 → 再高度回弹
 */
async function animateCapsule(from: CapsuleBox, to: CapsuleBox) {
  const token = ++animToken
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduceMotion) {
    placeCapsule(to)
    return
  }

  const goingDown = to.top > from.top
  const expandMs = 160
  const snapMs = 420
  const easeExpand = 'cubic-bezier(0.32, 0.72, 0, 1)'
  const easeSnap = 'cubic-bezier(0.22, 1.4, 0.36, 1)'

  capsule.opacity = 1

  if (goingDown) {
    const stretched = to.top + to.height - from.top
    capsule.transition = [
      `height ${expandMs}ms ${easeExpand}`,
      `width ${expandMs}ms ${easeExpand}`,
      `left ${expandMs}ms ${easeExpand}`,
    ].join(', ')
    capsule.top = from.top
    capsule.left = to.left
    capsule.width = to.width
    capsule.height = Math.max(stretched, to.height)

    if (!(await wait(expandMs, token))) return

    capsule.transition = [
      `top ${snapMs}ms ${easeSnap}`,
      `height ${snapMs}ms ${easeSnap}`,
      `width ${snapMs}ms ${easeSnap}`,
      `left ${snapMs}ms ${easeSnap}`,
    ].join(', ')
    capsule.top = to.top
    capsule.height = to.height
    capsule.width = to.width
    capsule.left = to.left
  } else {
    const stretched = from.top + from.height - to.top
    capsule.transition = [
      `top ${expandMs}ms ${easeExpand}`,
      `height ${expandMs}ms ${easeExpand}`,
      `width ${expandMs}ms ${easeExpand}`,
      `left ${expandMs}ms ${easeExpand}`,
    ].join(', ')
    capsule.top = to.top
    capsule.left = to.left
    capsule.width = to.width
    capsule.height = Math.max(stretched, from.height)

    if (!(await wait(expandMs, token))) return

    capsule.transition = [
      `height ${snapMs}ms ${easeSnap}`,
      `width ${snapMs}ms ${easeSnap}`,
      `left ${snapMs}ms ${easeSnap}`,
    ].join(', ')
    capsule.height = to.height
    capsule.width = to.width
    capsule.left = to.left
  }

  await wait(snapMs, token)
}

/** 查找当前选中叶子对应的 DOM */
function getActiveEl() {
  return navRef.value?.querySelector<HTMLElement>('[data-nav-active="true"]') ?? null
}

/** 根据当前选中叶子刷新胶囊位置 */
async function syncCapsule(animate: boolean) {
  await nextTick()

  const el = getActiveEl()
  if (!el || !navRef.value) {
    capsule.opacity = 0
    hasPlaced = false
    return
  }

  const box = measureBox(el)
  if (!box) return

  if (!hasPlaced || !animate) {
    placeCapsule(box)
    return
  }

  const from: CapsuleBox = {
    top: capsule.top,
    left: capsule.left,
    width: capsule.width,
    height: capsule.height,
  }

  // 目标与当前位置几乎重合时跳过动画
  const same =
    Math.abs(from.top - box.top) < 1 &&
    Math.abs(from.left - box.left) < 1 &&
    Math.abs(from.width - box.width) < 1 &&
    Math.abs(from.height - box.height) < 1

  if (same) {
    placeCapsule(box)
    return
  }

  await animateCapsule(from, box)
}

/** 切换目录展开：打开时子项交错入场，收起瞬间收拢 */
function toggleDirectory(key: string) {
  if (openMenus.value.includes(key)) {
    staggerToken += 1
    staggerParentKey.value = null
    stopStaggerTrack()
    openMenus.value = openMenus.value.filter((id) => id !== key)
    return
  }

  const childCount = getDirectChildCount(key)
  const token = ++staggerToken
  staggerParentKey.value = key
  openMenus.value = [...openMenus.value, key]
  startStaggerTrack(token)

  // 等最后一项 delay + 动画时长后再结束跟踪并最终贴合
  const totalMs =
    Math.min(Math.max(childCount - 1, 0), STAGGER_MAX_INDEX) * STAGGER_STEP_MS +
    STAGGER_DURATION_MS

  window.setTimeout(() => {
    if (token !== staggerToken) {
      return
    }
    stopStaggerTrack()
    staggerParentKey.value = null
    void syncCapsule(false)
  }, totalMs)
}

/** 折叠态气泡：递归收集子级（含嵌套目录分组） */
function buildPopoverEntries(nodes: MenuNode[]): PopoverEntry[] {
  const entries: PopoverEntry[] = []

  for (const node of nodes) {
    if (isMenuDirectory(node.type, node.children)) {
      entries.push({
        kind: 'group',
        key: `group-${node.id}`,
        label: node.name,
      })
      if (node.children?.length) {
        entries.push(...buildPopoverEntries(node.children))
      }
      continue
    }

    if (node.path) {
      entries.push({
        kind: 'link',
        key: `link-${node.id}`,
        node,
      })
    }
  }

  return entries
}

/** 行左边距（展开态按层级缩进） */
function rowPadClass(depth: number) {
  if (props.collapsed) return 'justify-center px-0'
  if (depth <= 0) return 'px-2.5'
  return depth === 1 ? 'ps-8 pe-2.5' : 'ps-11 pe-2.5'
}

//========================================生命周期========================================
watch(
  [() => props.menus, () => route.path],
  () => {
    syncOpenMenus()
  },
  { immediate: true, deep: true },
)

// 仅路由切换播放拉长 + 回弹；展开/折叠只做静默贴合
watch(
  () => route.path,
  () => {
    pendingAnimate = true
  },
)

watch(
  [visibleRows, () => props.collapsed],
  async () => {
    // 交错跟踪中由 rAF 负责贴合，避免和拉长动画抢
    if (staggerTracking.value) {
      pendingAnimate = false
      return
    }
    const shouldAnimate = pendingAnimate
    pendingAnimate = false
    await syncCapsule(shouldAnimate)
  },
)

onMounted(() => {
  syncCapsule(false)

  const nav = navRef.value
  if (!nav || typeof ResizeObserver === 'undefined') return

  // 侧栏宽度变化或字体换行时，静默重定位胶囊
  const ro = new ResizeObserver(() => {
    if (staggerTracking.value) {
      return
    }
    syncCapsule(false)
  })
  ro.observe(nav)

  onBeforeUnmount(() => {
    stopStaggerTrack()
    ro.disconnect()
  })
})
</script>

<template>
  <div
    ref="navRef"
    class="sidebar-nav relative"
  >
    <!-- 共享玻璃胶囊：滑动指示当前项 -->
    <div
      class="sidebar-nav__capsule"
      :style="capsuleStyle"
      aria-hidden="true"
    />

    <ul class="relative z-[1] space-y-1">
      <li
        v-for="row in visibleRows"
        :key="row.key"
        class="sidebar-nav__row"
        :class="row.staggerIndex >= 0 && 'sidebar-nav__row--enter'"
        :style="staggerDelayStyle(row.staggerIndex)"
      >
        <!-- 目录：展开 / 折叠 -->
        <template v-if="row.isDirectory">
          <!-- 折叠侧栏：右侧气泡展示子项（避免 Tooltip 嵌套抢点击） -->
          <UPopover
            v-if="collapsed"
            mode="hover"
            :enable-touch="true"
            :content="{ side: 'right', align: 'start', sideOffset: 8 }"
          >
            <button
              type="button"
              class="sidebar-nav__item flex h-12 w-full items-center justify-center rounded-full text-muted transition-colors hover:bg-elevated/60 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60"
              :class="row.isActiveBranch && 'font-medium text-primary'"
              :aria-label="row.node.name"
            >
              <UIcon
                :name="row.node.icon || 'i-heroicons-folder'"
                class="size-5 shrink-0"
              />
            </button>

            <template #content>
              <div class="min-w-48 p-1.5">
                <p class="px-2.5 pb-1.5 pt-1 text-xs font-medium text-muted">
                  {{ row.node.name }}
                </p>
                <template
                  v-for="entry in buildPopoverEntries(row.node.children || [])"
                  :key="entry.key"
                >
                  <p
                    v-if="entry.kind === 'group'"
                    class="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-dimmed"
                  >
                    {{ entry.label }}
                  </p>
                  <NuxtLink
                    v-else
                    :to="entry.node.path"
                    class="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-muted transition-colors hover:bg-elevated/60 hover:text-highlighted"
                    :class="
                      isPathActive(entry.node.path) &&
                      'bg-primary/10 font-medium text-primary'
                    "
                  >
                    <UIcon
                      :name="entry.node.icon || 'i-heroicons-document'"
                      class="size-4 shrink-0"
                    />
                    <span class="truncate">{{ entry.node.name }}</span>
                  </NuxtLink>
                </template>
              </div>
            </template>
          </UPopover>

          <!-- 展开侧栏：手风琴目录 -->
          <button
            v-else
            type="button"
            class="sidebar-nav__item flex h-12 w-full items-center gap-2.5 rounded-full text-muted transition-colors hover:bg-elevated/60 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60"
            :class="rowPadClass(row.depth)"
            :aria-expanded="openMenus.includes(row.key)"
            @click="toggleDirectory(row.key)"
          >
            <UIcon
              :name="row.node.icon || 'i-heroicons-folder'"
              class="size-5 shrink-0"
            />
            <span class="min-w-0 flex-1 truncate text-left text-sm">{{ row.node.name }}</span>
            <UIcon
              name="i-heroicons-chevron-down"
              class="size-4 shrink-0 opacity-55 transition-transform duration-200"
              :class="openMenus.includes(row.key) && 'rotate-180'"
            />
          </button>
        </template>

        <!-- 可跳转菜单项 -->
        <template v-else>
          <UTooltip
            v-if="collapsed"
            :text="row.node.name"
            :content="{ side: 'right' }"
          >
            <NuxtLink
              :to="row.node.path || '/'"
              class="sidebar-nav__item flex h-12 w-full items-center gap-2.5 rounded-full text-muted transition-colors hover:bg-elevated/60 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60"
              :class="[
                rowPadClass(row.depth),
                row.isActiveLeaf && 'font-medium text-primary hover:bg-transparent',
              ]"
              :data-nav-active="row.isActiveLeaf ? 'true' : undefined"
            >
              <UIcon
                :name="row.node.icon || 'i-heroicons-document'"
                class="size-5 shrink-0"
              />
            </NuxtLink>
          </UTooltip>

          <NuxtLink
            v-else
            :to="row.node.path || '/'"
            class="sidebar-nav__item flex h-12 w-full items-center gap-2.5 rounded-full text-muted transition-colors hover:bg-elevated/60 hover:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/60"
            :class="[
              rowPadClass(row.depth),
              row.isActiveLeaf && 'font-medium text-primary hover:bg-transparent',
            ]"
            :data-nav-active="row.isActiveLeaf ? 'true' : undefined"
          >
            <UIcon
              :name="row.node.icon || 'i-heroicons-document'"
              class="size-5 shrink-0"
            />
            <span class="min-w-0 flex-1 truncate text-left text-sm">{{ row.node.name }}</span>
          </NuxtLink>
        </template>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* ========================================玻璃胶囊======================================== */
.sidebar-nav__item {
  position: relative;
}

.sidebar-nav__capsule {
  position: absolute;
  z-index: 0;
  border-radius: 9999px;
  pointer-events: none;
  will-change: top, left, width, height, opacity;

  /* 半透明玻璃底 + 细高光描边 */
  background: linear-gradient(
    165deg,
    color-mix(in oklab, var(--ui-primary) 16%, transparent) 0%,
    color-mix(in oklab, var(--ui-primary) 7%, transparent) 100%
  );
  backdrop-filter: blur(12px) saturate(1.25);
  -webkit-backdrop-filter: blur(12px) saturate(1.25);
  border: 1px solid color-mix(in oklab, var(--ui-primary) 32%, white 55%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.55),
    inset 0 -0.5px 0 rgb(255 255 255 / 0.12),
    0 0 0 0.5px rgb(255 255 255 / 0.2),
    0 1px 2px rgb(0 0 0 / 0.04);
}

/* ========================================子菜单交错入场======================================== */
.sidebar-nav__row--enter {
  animation: sidebar-nav-stagger-in 280ms ease-out both;
}

@keyframes sidebar-nav-stagger-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sidebar-nav__capsule {
    transition: none !important;
  }

  .sidebar-nav__row--enter {
    animation: none;
  }
}
</style>

<style>
/* 暗色：玻璃高光改走白色描边 */
html.dark .sidebar-nav__capsule {
  background: linear-gradient(
    165deg,
    rgb(255 255 255 / 0.16) 0%,
    rgb(255 255 255 / 0.05) 100%
  );
  border-color: rgb(255 255 255 / 0.28);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.38),
    inset 0 -0.5px 0 rgb(255 255 255 / 0.06),
    0 0 0 0.5px rgb(255 255 255 / 0.08);
}
</style>
