/**
 * 新增部门
 * 后端 POST /sys/department/update
 */
import { z } from "zod";
import { defineApiEventHandler } from "~/server/utils/defineApiEventHandler";
import { serverApiFetch } from "~/utils/api";

const bodySchema = z.object({
  parentId: z.union([z.string(), z.number()]).default(-1),
  name: z.string().trim().min(1, "部门名称不能为空"),
  status: z.number().int().min(0).max(1).default(0),
  remarks: z.string().optional(),
});

export default defineApiEventHandler({
  validation: bodySchema,
  handler: async (event, payload) => {
    return await serverApiFetch(event, "/sys/department/update", {
      method: "POST",
      body: {
        parentId: payload.parentId,
        name: payload.name,
        status: payload.status,
        remarks: payload.remarks?.trim() || undefined,
      },
    }, true);
  },
});
