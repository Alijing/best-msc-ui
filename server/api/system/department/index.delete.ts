/**
 * 删除部门
 * 后端 POST /sys/department/del
 */
import { z } from "zod";
import { defineApiEventHandler } from "~/server/utils/defineApiEventHandler";
import { serverApiFetch } from "~/utils/api";

const bodySchema = z.object({
  ids: z.array(z.union([z.string().regex(/^\d+$/), z.number()])).min(1, "至少选择一个部门"),
});

export default defineApiEventHandler({
  validation: bodySchema,
  handler: async (event, payload) => {
    return await serverApiFetch(event, "/sys/department/del", {
      method: "POST",
      body: {
        ids: payload.ids.map((id) => String(id)),
      },
    }, true);
  },
});
