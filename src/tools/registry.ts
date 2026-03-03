import type { ToolDefinition } from "../types/tool.js";

type ToolLoader = () => Promise<ToolDefinition>;

const TOOL_LOADERS: Record<string, ToolLoader> = {
  get_user_by_email: async () =>
    (await import("./category-a/getUserByEmail.js")).getUserByEmail,
  get_user_by_id: async () =>
    (await import("./category-a/getUserById.js")).getUserById,
  get_users_by_segment: async () =>
    (await import("./category-a/getUsersBySegment.js")).getUsersBySegment,
  get_users_by_last_active_range: async () =>
    (await import("./category-a/getUsersByLastActiveRange.js"))
      .getUsersByLastActiveRange,
  get_users_by_attribute: async () =>
    (await import("./category-a/getUsersByAttribute.js")).getUsersByAttribute,

  get_campaigns: async () =>
    (await import("./category-b/getCampaigns.js")).getCampaigns,
  get_campaign_metrics: async () =>
    (await import("./category-b/getCampaignMetrics.js")).getCampaignMetrics,
  get_broadcasts: async () =>
    (await import("./category-b/getBroadcasts.js")).getBroadcasts,
  get_message_performance: async () =>
    (await import("./category-b/getMessagePerformance.js"))
      .getMessagePerformance,

  get_churned_users: async () =>
    (await import("./category-c/getChurnedUsers.js")).getChurnedUsers,
  get_active_users: async () =>
    (await import("./category-c/getActiveUsers.js")).getActiveUsers,
  compare_active_vs_churned_attributes: async () =>
    (await import("./category-c/compareActiveVsChurnedAttributes.js"))
      .compareActiveVsChurnedAttributes,
  calculate_revenue_leak: async () =>
    (await import("./category-c/calculateRevenueLeak.js")).calculateRevenueLeak,
  get_attribute_distribution: async () =>
    (await import("./category-c/getAttributeDistribution.js"))
      .getAttributeDistribution,
};

const loadedTools = new Map<string, ToolDefinition>();

export async function loadTool(name: string): Promise<ToolDefinition> {
  const cached = loadedTools.get(name);
  if (cached) return cached;

  const loader = TOOL_LOADERS[name];
  if (!loader) {
    throw new Error(`Unknown tool: ${name}`);
  }

  const tool = await loader();
  loadedTools.set(name, tool);
  return tool;
}

export function getAllToolNames(): string[] {
  return Object.keys(TOOL_LOADERS);
}

export async function loadTools(names: string[]): Promise<ToolDefinition[]> {
  return Promise.all(names.map(loadTool));
}

export async function loadAllTools(): Promise<ToolDefinition[]> {
  return loadTools(getAllToolNames());
}
