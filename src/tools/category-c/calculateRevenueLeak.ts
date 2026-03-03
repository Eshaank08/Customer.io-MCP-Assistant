import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import type { RevenueLeak } from "../../types/customerio.js";
import { getCustomerIOService } from "../../services/customerio.service.js";
import {
  daysSinceTimestamp,
  safeSubscriptionValue,
  SEMANTIC,
} from "../../semantic/definitions.js";

const inputSchema = z
  .object({
    period_days: z.number().int().positive().optional(),
  })
  .optional()
  .default({});

export const calculateRevenueLeak: ToolDefinition = {
  name: "calculate_revenue_leak",
  description:
    "Calculate revenue lost to churn — sum of subscription values for users who churned within the given period (default 90 days per semantic layer).",
  category: "intelligence",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const periodDays = parsed.period_days ?? SEMANTIC.REVENUE_LEAK_WINDOW_DAYS;

    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const recentlyChurned = allUsers.filter((u) => {
      if (!u.last_active_at) return false;
      const days = daysSinceTimestamp(u.last_active_at);
      return days > SEMANTIC.CHURNED_DAYS && days <= SEMANTIC.CHURNED_DAYS + periodDays;
    });

    const totalLost = recentlyChurned.reduce(
      (sum, u) => sum + safeSubscriptionValue(u.subscription_value),
      0
    );

    const result: RevenueLeak = {
      total_lost_revenue: Math.round(totalLost * 100) / 100,
      churned_user_count: recentlyChurned.length,
      average_lost_per_user:
        recentlyChurned.length > 0
          ? Math.round((totalLost / recentlyChurned.length) * 100) / 100
          : 0,
      period_days: periodDays,
    };

    return {
      success: true,
      data: result,
      meta: {
        tool: "calculate_revenue_leak",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
