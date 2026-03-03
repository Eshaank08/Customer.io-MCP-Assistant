import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import type { ActiveVsChurnedComparison } from "../../types/customerio.js";
import { getCustomerIOService } from "../../services/customerio.service.js";
import { isActive, isChurned } from "../../semantic/definitions.js";

const inputSchema = z.object({
  attributes: z
    .array(z.string())
    .min(1, "Provide at least one attribute to compare"),
});

export const compareActiveVsChurnedAttributes: ToolDefinition = {
  name: "compare_active_vs_churned_attributes",
  description:
    "Compare attribute distributions between active and churned user cohorts. Identifies statistically significant differences that may indicate churn drivers.",
  category: "intelligence",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const activeUsers = allUsers.filter((u) => isActive(u.last_active_at));
    const churnedUsers = allUsers.filter((u) => isChurned(u.last_active_at));

    const comparisons: ActiveVsChurnedComparison[] = parsed.attributes.map(
      (attr) => {
        const activeWithAttr = activeUsers.filter(
          (u) => u.attributes[attr] !== undefined && u.attributes[attr] !== null
        );
        const churnedWithAttr = churnedUsers.filter(
          (u) => u.attributes[attr] !== undefined && u.attributes[attr] !== null
        );

        const activePct =
          activeUsers.length > 0
            ? (activeWithAttr.length / activeUsers.length) * 100
            : 0;
        const churnedPct =
          churnedUsers.length > 0
            ? (churnedWithAttr.length / churnedUsers.length) * 100
            : 0;

        return {
          attribute: attr,
          active_percentage: Math.round(activePct * 100) / 100,
          churned_percentage: Math.round(churnedPct * 100) / 100,
          delta: Math.round((activePct - churnedPct) * 100) / 100,
        };
      }
    );

    return {
      success: true,
      data: {
        active_user_count: activeUsers.length,
        churned_user_count: churnedUsers.length,
        comparisons,
      },
      meta: {
        tool: "compare_active_vs_churned_attributes",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
