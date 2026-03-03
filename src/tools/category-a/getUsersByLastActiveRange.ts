import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "start_date must be YYYY-MM-DD format"),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "end_date must be YYYY-MM-DD format"),
});

export const getUsersByLastActiveRange: ToolDefinition = {
  name: "get_users_by_last_active_range",
  description:
    "Find users whose last activity falls within a specified date range. Useful for identifying engagement windows and dormancy periods.",
  category: "user-data",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);

    const startTs = Math.floor(new Date(parsed.start_date + "T00:00:00Z").getTime() / 1000);
    const endTs = Math.floor(new Date(parsed.end_date + "T23:59:59Z").getTime() / 1000);

    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const filtered = allUsers.filter((u) => {
      const la = u.last_active_at;
      return la !== undefined && la >= startTs && la <= endTs;
    });

    return {
      success: true,
      data: {
        start_date: parsed.start_date,
        end_date: parsed.end_date,
        user_count: filtered.length,
        users: filtered,
      },
      meta: {
        tool: "get_users_by_last_active_range",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
