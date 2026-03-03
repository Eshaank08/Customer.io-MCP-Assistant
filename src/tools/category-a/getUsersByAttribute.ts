import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  attribute: z.string().min(1, "Attribute name is required"),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const getUsersByAttribute: ToolDefinition = {
  name: "get_users_by_attribute",
  description:
    "Find users matching a specific attribute value. Useful for filtering by plan type, lead score, region, or any custom attribute.",
  category: "user-data",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const filtered = allUsers.filter((u) => {
      const attrValue = u.attributes[parsed.attribute];
      return String(attrValue) === String(parsed.value);
    });

    return {
      success: true,
      data: {
        attribute: parsed.attribute,
        value: parsed.value,
        user_count: filtered.length,
        users: filtered,
      },
      meta: {
        tool: "get_users_by_attribute",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
