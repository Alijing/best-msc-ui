/**
 * 部门树分页列表
 * 后端 POST /sys/department/list
 */
import { z } from "zod";
import { defineApiEventHandler } from "~/server/utils/defineApiEventHandler";
import { serverApiFetch } from "~/utils/api";
import type { ApiResponse, ListResponse } from "~/types/api";
import type { DepartmentNode } from "~/stores/types/department";

const querySchema = z.object({
  pageIndex: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  name: z.string().optional(),
  parentId: z.union([z.string(), z.number()]).optional(),
});

export default defineApiEventHandler({
  validation: querySchema,
  handler: async (event, payload) => {
    const body: Record<string, unknown> = {
      pageIndex: payload.pageIndex,
      pageSize: payload.pageSize,
    };
    if (payload.name?.trim()) {
      body.name = payload.name.trim();
    }
    if (payload.parentId !== undefined && payload.parentId !== null && payload.parentId !== "") {
      body.parentId = payload.parentId;
    }

    return await serverApiFetch<ApiResponse<ListResponse<DepartmentNode>>>(
      event,
      "/sys/department/list",
      {
        method: "POST",
        body,
      },
      true,
    );
  },
});
