import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  campaign_id: z.number().int().positive("Campaign ID must be a positive integer"),
});

export const getCampaignMetrics: ToolDefinition = {
  name: "get_campaign_metrics",
  description:
    "Get delivery and engagement metrics for a specific campaign — sent, delivered, opened, clicked, bounced, unsubscribed, open rate, click rate.",
  category: "engagement",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const metrics = await service.getCampaignMetrics(parsed.campaign_id);

    return {
      success: true,
      data: metrics,
      meta: {
        tool: "get_campaign_metrics",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
