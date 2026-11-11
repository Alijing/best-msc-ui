/**
 * 更新部门
 * 后端 POST /sys/department/update
 */
import { z } from "zod";
import { defineApiEventHandler } from "~/server/utils/defineApiEventHandler";
import { serverApiFetch } from "~/utils/api";

const bodySchema = z.object({
  id: z.union([z.string().regex(/^\d+$/), z.number()]),
  parentId: z.union([z.string(), z.number()]),
  name: z.string().trim().min(1, "部门名称不能为空"),
  status: z.number().int().min(0).max(1),
  remarks: z.string().optional(),
});

export default defineApiEventHandler({
  validation: bodySchema,
  handler: async (event, payload) => {
    return await serverApiFetch(event, "/sys/department/update", {
      method: "POST",
      body: {
        id: payload.id,
        parentId: payload.parentId,
        name: payload.name,
        status: payload.status,
        remarks: payload.remarks?.trim() || undefined,
      },
    }, true);
  },
});
