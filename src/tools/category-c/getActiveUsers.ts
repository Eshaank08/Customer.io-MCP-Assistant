import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";
import {
  isActive,
  safeSubscriptionValue,
  SEMANTIC,
} from "../../semantic/definitions.js";

const inputSchema = z.object({}).optional().default({});

export const getActiveUsers: ToolDefinition = {
  name: "get_active_users",
  description: `Identify active users — those whose last activity was within ${SEMANTIC.ACTIVE_DAYS} days (per semantic layer). Returns users, count, and total MRR.`,
  category: "intelligence",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    inputSchema.parse(input);
    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const active = allUsers.filter((u) => isActive(u.last_active_at));
    const mrr = active.reduce(
      (sum, u) => sum + safeSubscriptionValue(u.subscription_value),
      0
    );

    return {
      success: true,
      data: {
        active_count: active.length,
        mrr,
        threshold_days: SEMANTIC.ACTIVE_DAYS,
        users: active,
      },
      meta: {
        tool: "get_active_users",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
