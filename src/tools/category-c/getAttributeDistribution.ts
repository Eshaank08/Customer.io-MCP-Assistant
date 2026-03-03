import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import type { AttributeDistribution } from "../../types/customerio.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  attribute: z.string().min(1, "Attribute name is required"),
});

export const getAttributeDistribution: ToolDefinition = {
  name: "get_attribute_distribution",
  description:
    "Analyze the distribution of a specific attribute across all users. Returns value counts and percentages, useful for understanding plan mix, regions, or any categorical data.",
  category: "intelligence",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const allUsers = await service.getCustomers();

    const counts = new Map<string, number>();
    let total = 0;

    for (const user of allUsers) {
      const val = user.attributes[parsed.attribute];
      if (val !== undefined && val !== null) {
        const key = String(val);
        counts.set(key, (counts.get(key) ?? 0) + 1);
        total++;
      }
    }

    const values = Array.from(counts.entries())
      .map(([value, count]) => ({
        value,
        count,
        percentage: total > 0 ? Math.round((count / total) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const distribution: AttributeDistribution = {
      attribute: parsed.attribute,
      values,
    };

    return {
      success: true,
      data: {
        total_users_with_attribute: total,
        total_users_scanned: allUsers.length,
        distribution,
      },
      meta: {
        tool: "get_attribute_distribution",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
