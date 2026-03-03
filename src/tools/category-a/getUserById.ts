import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  id: z.string().min(1, "User ID is required"),
});

export const getUserById: ToolDefinition = {
  name: "get_user_by_id",
  description:
    "Retrieve a Customer.io user profile by their unique ID. Returns full profile including attributes and activity data.",
  category: "user-data",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const user = await service.getUserById(parsed.id);

    return {
      success: true,
      data: user,
      meta: {
        tool: "get_user_by_id",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
