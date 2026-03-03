import { z } from "zod";
import type { ToolDefinition, ToolResult } from "../../types/tool.js";
import { getCustomerIOService } from "../../services/customerio.service.js";

const inputSchema = z.object({
  email: z.string().email("A valid email address is required"),
});

export const getUserByEmail: ToolDefinition = {
  name: "get_user_by_email",
  description:
    "Look up a Customer.io user profile by email address. Returns the full user profile object including attributes, activity timestamps, and subscription value.",
  category: "user-data",
  inputSchema,
  async execute(input: unknown): Promise<ToolResult> {
    const start = Date.now();
    const parsed = inputSchema.parse(input);
    const service = getCustomerIOService();
    const user = await service.getUserByEmail(parsed.email);

    return {
      success: true,
      data: user ?? { message: "No user found with this email" },
      meta: {
        tool: "get_user_by_email",
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        cached: false,
      },
    };
  },
};
