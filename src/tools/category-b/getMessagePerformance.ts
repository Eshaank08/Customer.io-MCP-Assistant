import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  campaign_id: z.number().int().positive("Campaign ID must be a positive integer"),
});

export const getMessagePerformance: ToolDefinition = {
  name: "get_message_performance",
  description:
    "Get per-message performance data for a campaign — delivery, open, and click metrics for each individual message/variant.",
  category: "engagement",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const messages = await service.getMessagePerformance(parsed.campaign_id);

    return {
      success: true,
      data: {
        campaign_id: parsed.campaign_id,
        message_count: messages.length,
        messages,
      },
      meta: {
        tool: "get_message_performance",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
