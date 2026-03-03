import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z
  .object({
    active_only: z.boolean().optional().default(false),
  })
  .optional()
  .default({});

export const getCampaigns: ToolDefinition = {
  name: "get_campaigns",
  description:
    "List all campaigns in Customer.io. Optionally filter to active campaigns only. Returns campaign names, types, and status.",
  category: "engagement",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    let campaigns = await service.getCampaigns();

    if (parsed.active_only) {
      campaigns = campaigns.filter((c) => c.active);
    }

    return {
      success: true,
      data: {
        campaign_count: campaigns.length,
        campaigns,
      },
      meta: {
        tool: "get_campaigns",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
