<template>
  <UModal
    v-model:open="open"
    :title="dialogTitle"
    :dismissible="false"
    :ui="{
      content: 'w-full max-w-xl',
      footer: 'justify-end',
    }"
  >
    <template #body>
      <p
        v-if="!isEdit && parentName"
        class="mb-4 text-sm text-gray-500 dark:text-gray-400"
      >
        上级菜单：{{ parentName }}
      </p>

      <UForm
        ref="formRef"
        :schema="schema"
        :state="formData"
        class="space-y-4"
        @submit="onSubmit"
      >
        <UFormField
          label="菜单类型"
          name="type"
          orientation="horizontal"
          :ui="fieldUi"
          required
        >
          <URadioGroup
            v-model="formData.type"
            :items="typeRadioItems"
            :disabled="isEdit && hasChildren"
            orientation="horizontal"
            :ui="{ fieldset: 'flex flex-row gap-4' }"
          />
          <template
            v-if="isEdit && hasChildren"
            #hint
          >
            已有下级，不可改为菜单
          </template>
        </UFormField>

        <UFormField
          label="菜单名称"
          name="i18ns"
          orientation="horizontal"
          :ui="fieldUi"
          required
        >
          <div class="flex flex-col gap-2">
            <UFormField
              v-for="(lang, index) in supportedLanguages"
              :key="lang.id"
              :name="`i18ns.${index}.name`"
              orientation="horizontal"
              :ui="{
                container: 'flex items-center',
                error: 'absolute left-[275px] !mt-0 whitespace-nowrap',
              }"
            >
              <template #label>
                <span class="text-xs text-gray-500 w-[40px] shrink-0">{{
                  lang.label
                }}</span>
              </template>
              <UInput
                v-model="formData.i18ns[index]!.name"
                :placeholder="`${lang.label}名称`"
                class="w-[268px]"
              />
            </UFormField>
          </div>
        </UFormField>

        <UFormField
          label="菜单路径"
          name="path"
          orientation="horizontal"
          :ui="pathFieldUi"
          required
          :help="
            isDirectory
              ? '目录填写分组路径（如 /system），侧栏不会跳转'
              : '菜单填写可跳转路由路径'
          "
        >
          <UInput
            v-model="formData.path"
            :placeholder="isDirectory ? '如 /system' : '请输入菜单路径'"
            :disabled="isEdit"
            class="w-[300px]"
          />
        </UFormField>

        <UFormField
          label="权限Key"
          name="permKey"
          orientation="horizontal"
          :ui="fieldUi"
          :required="!isDirectory"
        >
          <UInput
            v-model="formData.permKey"
            :placeholder="
              isDirectory ? '目录可选填权限Key' : '请输入权限Key'
            "
            class="w-[300px]"
          />
        </UFormField>

        <UFormField
          v-if="!isDirectory"
          label="按钮权限"
          name="permission"
          orientation="horizontal"
          :ui="permissionFieldUi"
          help="声明该菜单可配置的操作；角色授权只能从中勾选"
        >
          <div class="flex flex-wrap gap-x-4 gap-y-2 py-1">
            <UCheckbox
              v-for="opt in MENU_PERMISSION_OPTIONS"
              :key="opt.value"
              :model-value="formData.permission.includes(opt.value)"
              :label="opt.label"
              @update:model-value="
                (val) => togglePermission(opt.value, val === true)
              "
            />
          </div>
        </UFormField>

        <UFormField
          label="图标"
          name="icon"
          orientation="horizontal"
          :ui="fieldUi"
        >
          <IconPicker
            v-model="formData.icon"
            placeholder="请选择图标"
          />
        </UFormField>

        <UFormField
          label="排序"
          name="sort"
          orientation="horizontal"
          :ui="fieldUi"
        >
          <UInput
            v-model.number="formData.sort"
            type="number"
            placeholder="请输入排序值"
            class="w-[300px]"
          />
        </UFormField>

        <UFormField
          label="状态"
          name="status"
          orientation="horizontal"
          :ui="fieldUi"
        >
          <USwitch
            :model-value="formData.status === 1"
            @update:model-value="(val) => (formData.status = val ? 1 : 0)"
          >
            <template #label>
              {{ formData.status === 1 ? "启用" : "禁用" }}
            </template>
          </USwitch>
        </UFormField>
      </UForm>
    </template>

    <template #footer="{ close }">
      <UButton
        color="neutral"
        variant="ghost"
        @click="close"
      >
        取消
      </UButton>
      <UButton
        type="button"
        color="primary"
        :loading="loading"
        @click="handleSubmit"
      >
        确定
      </UButton>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, reactive } from "vue";
import * as z from "zod";
import type { FormSubmitEvent } from "@nuxt/ui";
import type { UpdateMenu } from "~/stores/types/menu";

const supportedLanguages = [
  { id: 0 as const, label: "中文", locale: "zh" },
  { id: 1 as const, label: "英文", locale: "en" },
];

const fieldUi = {
  root: "!justify-start",
  wrapper: "w-[80px] shrink-0",
  container: "flex items-center",
  error: "!mt-0 ms-2",
};

/** 横向布局下让 help 落在输入框下方，而不是右侧 */
const pathFieldUi = {
  ...fieldUi,
  container: "flex flex-col items-start gap-1",
  help: "text-xs text-muted",
  error: "!mt-0",
};

/** 按钮权限字段：多选与说明垂直排列 */
const permissionFieldUi = {
  ...fieldUi,
  container: "flex flex-col items-start gap-1",
  help: "text-xs text-muted",
  error: "!mt-0",
};

const typeRadioItems = MENU_TYPE_OPTIONS.map((item) => ({
  label: item.label,
  value: item.value,
}));

const pathSchema = z
  .string()
  .min(1, "请输入菜单路径")
  .regex(/^\/[a-zA-Z0-9_\/]+$/, "路径格式错误，只允许字母、数字、下划线和斜杠");

function createMenuSchema() {
  return z
    .object({
      type: z.union([z.literal(MENU_TYPE.DIRECTORY), z.literal(MENU_TYPE.MENU)]),
      path: z.string(),
      icon: z.string().optional(),
      permKey: z.string().optional(),
      // 菜单可配置按钮操作
      permission: z.array(z.string()),
      sort: z.number().int().min(0).optional(),
      status: z.number().int().min(0).max(1),
      i18ns: z.tuple(
        supportedLanguages.map((lang) =>
          z.object({
            id: z.literal(lang.id),
            name: z.string().min(1, `${lang.label}名称不能为空`),
          }),
        ) as unknown as [z.ZodTypeAny, ...z.ZodTypeAny[]],
      ),
    })
    .superRefine((data, ctx) => {
      const pathResult = pathSchema.safeParse(data.path);
      if (!pathResult.success) {
        pathResult.error.issues.forEach((issue) => {
          ctx.addIssue({ ...issue, path: ["path"] });
        });
      }

      if (
        data.type === MENU_TYPE.MENU &&
        (!data.permKey || !data.permKey.trim())
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "请输入权限标识",
          path: ["permKey"],
        });
      }
    });
}

type Schema = z.output<ReturnType<typeof createMenuSchema>>;

function createEmptyI18ns() {
  return supportedLanguages.map((lang) => ({
    id: lang.id,
    name: "",
  }));
}

const props = withDefaults(
  defineProps<{
    menuId?: number | string | null;
    parentId?: number | string | null;
    parentName?: string;
    hasChildren?: boolean;
    mode?: "add" | "edit";
  }>(),
  {
    menuId: null,
    parentId: MENU_ROOT_PARENT_ID,
    parentName: "",
    hasChildren: false,
    mode: "add",
  },
);

const emit = defineEmits<{
  (e: "success"): void;
  (e: "update:open", value: boolean): void;
}>();

const open = defineModel<boolean>("open", { default: false });

const isEdit = computed(() => props.mode === "edit");
const isRootAdd = computed(
  () =>
    !isEdit.value &&
    (props.parentId === null ||
      props.parentId === undefined ||
      props.parentId === MENU_ROOT_PARENT_ID ||
      props.parentId === "0"),
);
const dialogTitle = computed(() => {
  if (isEdit.value) return "编辑菜单";
  if (isRootAdd.value) return "新增根菜单";
  return "新增下级菜单";
});

const menuStore = useMenuStore();
const schema = createMenuSchema();

const formData = reactive<Schema>({
  type: MENU_TYPE.MENU,
  path: "",
  icon: "",
  permKey: "",
  permission: [...DEFAULT_MENU_PERMISSIONS],
  sort: 0,
  status: 1,
  i18ns: createEmptyI18ns() as Schema["i18ns"],
});

const isDirectory = computed(() => formData.type === MENU_TYPE.DIRECTORY);

const loading = ref(false);
const formRef = ref();
const currentParentId = ref<number | string>(MENU_ROOT_PARENT_ID);

/** 切换某个按钮权限勾选 */
function togglePermission(value: string, checked: boolean) {
  if (checked) {
    if (!formData.permission.includes(value)) {
      formData.permission = [...formData.permission, value];
    }
    return;
  }
  formData.permission = formData.permission.filter((item) => item !== value);
}

function resetForm() {
  const isRoot =
    props.parentId === null ||
    props.parentId === undefined ||
    props.parentId === MENU_ROOT_PARENT_ID ||
    props.parentId === "0";
  // 根节点默认目录，下级默认菜单
  formData.type = isRoot ? MENU_TYPE.DIRECTORY : MENU_TYPE.MENU;
  formData.path = "";
  formData.icon = "";
  formData.permKey = "";
  formData.permission = isRoot ? [] : [...DEFAULT_MENU_PERMISSIONS];
  formData.sort = 0;
  formData.status = 1;
  formData.i18ns = createEmptyI18ns() as Schema["i18ns"];
  currentParentId.value = props.parentId ?? MENU_ROOT_PARENT_ID;
}

// 目录强制空按钮权限；切到菜单时若为空则填默认四项
watch(
  () => formData.type,
  (type) => {
    if (type === MENU_TYPE.DIRECTORY) {
      formData.permission = [];
      return;
    }
    if (!formData.permission.length) {
      formData.permission = [...DEFAULT_MENU_PERMISSIONS];
    }
  },
);

watch(
  open,
  async (newVal) => {
    if (!newVal) return;

    if (isEdit.value && props.menuId) {
      const node = await menuStore.fetchMenuById(props.menuId);
      if (node) {
        currentParentId.value = node.parentId ?? MENU_ROOT_PARENT_ID;
        formData.type =
          node.type === MENU_TYPE.DIRECTORY || node.type === MENU_TYPE.MENU
            ? node.type
            : props.hasChildren
              ? MENU_TYPE.DIRECTORY
              : MENU_TYPE.MENU;
        formData.path = node.path;
        formData.icon = node.icon || "";
        formData.permKey = node.permKey || "";
        formData.permission =
          formData.type === MENU_TYPE.DIRECTORY
            ? []
            : normalizePermissionList(node.permission);
        formData.sort = node.sort ?? 0;
        formData.status = node.status ?? 1;
        formData.i18ns = createEmptyI18ns().map((emptyI18n) => {
          const nodeI18n = node.i18ns?.find((i) => i.id === emptyI18n.id);
          return {
            ...emptyI18n,
            name: nodeI18n?.name || "",
          };
        }) as Schema["i18ns"];
      }
    } else {
      resetForm();
    }
  },
  { immediate: true },
);

async function handleSubmit() {
  if (formRef.value) {
    await formRef.value.submit();
  }
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  if (loading.value) return;

  loading.value = true;
  try {
    // 新增时校验路径唯一；编辑时路径只读，跳过
    if (!isEdit.value) {
      const available = await menuStore.checkPathExist(event.data.path);
      if (!available) {
        return;
      }
    }

    const payload: UpdateMenu = {
      ...event.data,
      id: isEdit.value ? props.menuId : undefined,
      parentId: isEdit.value
        ? currentParentId.value
        : (props.parentId ?? MENU_ROOT_PARENT_ID),
      icon: event.data.icon || "",
      permKey: event.data.permKey?.trim() || undefined,
      // 目录不配按钮；菜单提交已声明清单
      permission:
        event.data.type === MENU_TYPE.DIRECTORY
          ? []
          : normalizePermissionList(event.data.permission),
    };

    if (isEdit.value) {
      await menuStore.updateMenu(payload);
    } else {
      await menuStore.createMenu(payload);
    }

    emit("success");
    await nextTick();
    emit("update:open", false);
  } catch (error: unknown) {
    console.error("操作失败:", error);
  } finally {
    loading.value = false;
  }
}
</script>
