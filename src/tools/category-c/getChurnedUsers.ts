import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";
import {
  isChurned,
  safeSubscriptionValue,
  SEMANTIC,
} from "../../semantic/definitions.js";

const inputSchema = z.object({}).optional().default({});

export const getChurnedUsers: ToolDefinition = {
  name: "get_churned_users",
  description: `Identify churned users — those whose last activity was more than ${SEMANTIC.CHURNED_DAYS} days ago (per semantic layer). Returns users, count, and total lost subscription value.`,
  category: "intelligence",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    inputSchema.parse(input);
    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const churned = allUsers.filter((u) => isChurned(u.last_active_at));
    const totalLostValue = churned.reduce(
      (sum, u) => sum + safeSubscriptionValue(u.subscription_value),
      0
    );

    return {
      success: true,
      data: {
        churned_count: churned.length,
        total_lost_subscription_value: totalLostValue,
        threshold_days: SEMANTIC.CHURNED_DAYS,
        users: churned,
      },
      meta: {
        tool: "get_churned_users",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
