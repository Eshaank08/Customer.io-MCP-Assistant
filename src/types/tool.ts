import { z } from "zod";

export interface ToolDefinition {
  name: string;
  description: string;
  category: "user-data" | "engagement" | "intelligence";
  inputSchema: z.ZodType<unknown>;
  execute: (input: unknown) => Promise<ToolResult>;
}

export interface ToolResult {
  success: boolean;
  data: unknown;
  meta: ToolResultMeta;
}

export interface ToolResultMeta {
  tool: string;
  executedAt: string;
  durationMs: number;
  cached: boolean;
}

export interface ToolInvocationLog {
  tool: string;
  input: unknown;
  result: ToolResult;
  timestamp: string;
  durationMs: number;
}

export type ToolCategory = ToolDefinition["category"];

export const CATEGORY_TOOLS: Record<ToolCategory, string[]> = {
  "user-data": [
    "get_user_by_email",
    "get_user_by_id",
    "get_users_by_segment",
    "get_users_by_last_active_range",
    "get_users_by_attribute",
  ],
  engagement: [
    "get_campaigns",
    "get_campaign_metrics",
    "get_broadcasts",
    "get_message_performance",
  ],
  intelligence: [
    "get_churned_users",
    "get_active_users",
    "compare_active_vs_churned_attributes",
    "calculate_revenue_leak",
    "get_attribute_distribution",
  ],
};
