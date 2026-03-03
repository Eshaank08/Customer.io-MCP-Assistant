import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({}).optional().default({});

export const getBroadcasts: ToolDefinition = {
  name: "get_broadcasts",
  description:
    "List all broadcasts in Customer.io. Returns broadcast names, types, and creation timestamps.",
  category: "engagement",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    inputSchema.parse(input);
    const service = getCustomerIOService();
    const broadcasts = await service.getBroadcasts();

    return {
      success: true,
      data: {
        broadcast_count: broadcasts.length,
        broadcasts,
      },
      meta: {
        tool: "get_broadcasts",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
