import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  segment_id: z.number().int().positive("Segment ID must be a positive integer"),
});

export const getUsersBySegment: ToolDefinition = {
  name: "get_users_by_segment",
  description:
    "Get all users belonging to a specific Customer.io segment by segment ID. Returns a list of user profiles.",
  category: "user-data",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const result = await service.getUsersBySegment(parsed.segment_id);

    return {
      success: true,
      data: {
        segment_id: parsed.segment_id,
        user_count: result.users.length,
        users: result.users,
      },
      meta: {
        tool: "get_users_by_segment",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
