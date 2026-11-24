<script setup lang="ts">
import * as z from "zod";
import type { FormSubmitEvent } from "@nuxt/ui";
import type { DepartmentNode, DepartmentOption } from "~/stores/types/department";

/** 与后端约定一致：根部门 parentId 为 -1 */
const ROOT_PARENT_ID = "-1";

const open = defineModel<boolean>("open", { default: false });

const props = withDefaults(
  defineProps<{
    department?: DepartmentNode | null;
    parentId?: string | number | null;
    parentOptions?: DepartmentOption[];
  }>(),
  {
    department: null,
    parentId: ROOT_PARENT_ID,
    parentOptions: () => [],
  },
);

const emit = defineEmits<{
  success: [];
}>();

const departmentStore = useDepartmentStore();
const toast = useToast();

const isEdit = computed(
  () =>
    props.department?.id !== undefined &&
    props.department?.id !== null &&
    props.department?.id !== "",
);

const title = computed(() => {
  if (isEdit.value) {
    return "编辑部门";
  }
  if (
    props.parentId !== undefined &&
    props.parentId !== null &&
    String(props.parentId) !== ROOT_PARENT_ID
  ) {
    return "新增下级部门";
  }
  return "新增部门";
});

const schema = z.object({
  name: z.string().trim().min(1, "请输入部门名称").max(100, "部门名称不能超过 100 个字符"),
  parentId: z.string().min(1, "请选择上级部门"),
  status: z.coerce.number().int().min(0).max(1),
  remarks: z.string().max(500, "备注不能超过 500 个字符"),
});

type Schema = z.output<typeof schema>;

const state = reactive({
  name: "",
  parentId: ROOT_PARENT_ID,
  status: 0,
  remarks: "",
});

const loading = ref(false);
const formRef = ref<{ submit: () => Promise<void> } | null>(null);

const fieldUi = {
  root: "!justify-start items-start",
  wrapper: "w-[96px] shrink-0 pt-2",
  container: "flex min-w-0 flex-1 flex-col items-stretch",
  error: "!mt-1 !ms-0 h-5 overflow-hidden whitespace-nowrap leading-5",
  help: "mt-1 text-muted",
};

const selectItems = computed(() =>
  props.parentOptions.length
    ? props.parentOptions
    : [{ label: "无（根部门）", value: ROOT_PARENT_ID }],
);

function resolveParentLabel(value: unknown) {
  const key =
    value === null || value === undefined || value === ""
      ? ROOT_PARENT_ID
      : String(value);
  const matched = selectItems.value.find((item) => item.value === key);
  return matched?.label ?? (key === ROOT_PARENT_ID ? "无（根部门）" : key);
}

function normalizeParentId(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "" || value === 0 || value === "0") {
    return ROOT_PARENT_ID;
  }
  return String(value);
}

watch(open, (visible) => {
  if (!visible) {
    return;
  }

  const current = props.department;
  if (current) {
    state.name = current.name ?? "";
    state.parentId = normalizeParentId(current.parentId);
    state.status = current.status === 1 ? 1 : 0;
    state.remarks = current.remarks ?? "";
    return;
  }

  state.name = "";
  state.parentId = normalizeParentId(props.parentId);
  state.status = 0;
  state.remarks = "";
});

async function handleSubmit() {
  await formRef.value?.submit();
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  if (loading.value) {
    return;
  }

  loading.value = true;
  try {
    const payload = {
      parentId: event.data.parentId,
      name: event.data.name,
      status: event.data.status,
      remarks: event.data.remarks.trim(),
      ...(isEdit.value && props.department ? { id: props.department.id } : {}),
    };

    if (isEdit.value) {
      await departmentStore.updateDepartment(payload);
    } else {
      await departmentStore.createDepartment(payload);
    }

    toast.add({
      title: isEdit.value ? "更新成功" : "新增成功",
      color: "success",
    });
    emit("success");
    open.value = false;
  } catch (error: unknown) {
    toast.add({
      title: "保存失败",
      description: readApiError(error),
      color: "error",
    });
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :dismissible="false"
    :ui="{
      content: 'w-full max-w-xl',
      footer: 'justify-end',
    }"
  >
    <template #body>
      <UForm
        ref="formRef"
        :schema="schema"
        :state="state"
        class="space-y-4"
        @submit="onSubmit"
      >
        <UFormField
          label="上级部门"
          name="parentId"
          orientation="horizontal"
          :ui="fieldUi"
          required
        >
          <USelectMenu
            :model-value="String(state.parentId || ROOT_PARENT_ID)"
            :items="selectItems"
            value-key="value"
            label-key="label"
            placeholder="请选择上级部门"
            class="w-[360px]"
            :search-input="{
              placeholder: '搜索上级部门...',
              icon: 'i-lucide-search',
            }"
            @update:model-value="(value: unknown) => { state.parentId = value == null || value === '' ? ROOT_PARENT_ID : String(value) }"
          >
            <template #default="{ modelValue }">
              <span class="truncate">{{ resolveParentLabel(modelValue) }}</span>
            </template>
          </USelectMenu>
        </UFormField>

        <UFormField
          label="部门名称"
          name="name"
          orientation="horizontal"
          :ui="fieldUi"
          required
        >
          <UInput
            v-model="state.name"
            placeholder="请输入部门名称"
            class="w-[360px]"
          />
        </UFormField>

        <UFormField
          label="状态"
          name="status"
          orientation="horizontal"
          :ui="fieldUi"
        >
          <USwitch
            :model-value="state.status === 0"
            @update:model-value="(val: boolean) => (state.status = val ? 0 : 1)"
          >
            <template #label>
              {{ state.status === 0 ? "启用" : "禁用" }}
            </template>
          </USwitch>
        </UFormField>

        <UFormField
          label="备注"
          name="remarks"
          orientation="horizontal"
          :ui="fieldUi"
        >
          <UTextarea
            v-model="state.remarks"
            placeholder="请输入备注"
            :rows="3"
            class="w-[360px]"
          />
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
